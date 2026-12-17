"use client";

import { useState } from "react";
import axios from "axios";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { toast } from "sonner";
import { getApiErrorMessage, IS_MOCK_MODE, plansApi, unwrapApiData, uploadApi } from "@/lib/api";
import { normalizePlan } from "@/lib/api-adapters";
import { compressImageForUpload } from "@/lib/image-compression";
import { buildPlanMediaPayload, type UploadedMediaDraft } from "@/lib/media-builder";
import { queryKeys } from "@/lib/queryKeys";
import { useStore } from "@/store/useStore";
import type {
  CreatePlanPayload,
  Plan,
  PublicUserProfile,
  UploadMediaResponse,
  VideoProcessingStatus,
} from "@/types";

export interface CreatePlanInput {
  titre: string;
  description: string;
  ville: string;
  categoryIds: string[];
  showInReels?: boolean;
  imageFiles?: File[];
  videoFile?: File | null;
  videoMeta?: { width?: number; height?: number; durationMs?: number } | null;
  latitude?: number | null;
  longitude?: number | null;
}

interface UseCreatePlanOptions {
  onSuccess?: (data: { id: string }) => void;
}

function getImageDimensions(file: File): Promise<{ width?: number; height?: number }> {
  if (typeof window === "undefined") return Promise.resolve({});
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const width = img.naturalWidth || undefined;
      const height = img.naturalHeight || undefined;
      URL.revokeObjectURL(url);
      resolve({ width, height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({});
    };
    img.src = url;
  });
}

export function useCreatePlan(options?: UseCreatePlanOptions) {
  const router = useRouter();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStage, setUploadStage] = useState<"idle" | "uploading" | "creating">("idle");
  const [videoProcessingStatus, setVideoProcessingStatus] = useState<VideoProcessingStatus | null>(
    null
  );

  const mutation = useMutation({
    mutationFn: async (input: CreatePlanInput) => {
      setVideoProcessingStatus(null);

      if (IS_MOCK_MODE) {
        setUploadStage("uploading");
        setUploadProgress(60);
        await new Promise((resolve) => setTimeout(resolve, 600));
        setUploadProgress(100);
        setUploadStage("creating");
        await new Promise((resolve) => setTimeout(resolve, 400));
        return { id: `plan-${Date.now()}` };
      }

      const uploadedPublicIds: string[] = [];
      const photoDrafts: UploadedMediaDraft[] = [];
      let videoDraft: UploadedMediaDraft | null = null;
      const cleanupUploadedMedia = async () => {
        if (uploadedPublicIds.length === 0) return;
        try {
          await uploadApi.deleteMedia(uploadedPublicIds);
        } catch (cleanupError) {
          toast.error(
            `Impossible de nettoyer les médias importés : ${getApiErrorMessage(cleanupError)}`
          );
        }
      };

      const uploadSingleFile = async (
        file: File,
        onProgress?: (percent: number) => void
      ): Promise<{ media: UploadMediaResponse; canDelete: boolean }> => {
        try {
          const uploadRes = await uploadApi.uploadMedia(file, onProgress);
          return {
            media: unwrapApiData<UploadMediaResponse>(uploadRes.data),
            canDelete: true,
          };
        } catch (err) {
          if (axios.isAxiosError(err) && err.response?.status === 413) {
            return {
              media: await uploadApi.uploadDirectToCloudinary(file, onProgress),
              canDelete: true,
            };
          }
          throw err;
        }
      };

      const imageQueue = input.imageFiles ?? [];
      if (imageQueue.length > 0 && input.videoFile) {
        throw new Error("Un plan contient soit une vidéo, soit des photos, jamais les deux.");
      }

      if (imageQueue.length > 0 || input.videoFile) {
        setUploadStage("uploading");
        setUploadProgress(0);

        if (imageQueue.length > 0) {
          const compressedImages = await Promise.all(
            imageQueue.map((img) => compressImageForUpload(img, 1600, 0.82))
          );
          const dimensions = await Promise.all(compressedImages.map((f) => getImageDimensions(f)));
          const progresses = new Array<number>(compressedImages.length).fill(0);
          const updateAggregateProgress = () => {
            const sum = progresses.reduce((a, b) => a + b, 0);
            setUploadProgress(Math.round(sum / compressedImages.length));
          };

          const results = await Promise.all(
            compressedImages.map((imgFile, idx) =>
              uploadSingleFile(imgFile, (pct) => {
                progresses[idx] = pct;
                updateAggregateProgress();
              })
            )
          );

          results.forEach(({ media: uploaded, canDelete }, idx) => {
            if (canDelete && uploaded.publicId) uploadedPublicIds.push(uploaded.publicId);
            if (uploaded?.url) {
              photoDrafts.push({
                url: uploaded.url,
                publicId: uploaded.publicId,
                width: uploaded.width ?? dimensions[idx]?.width,
                height: uploaded.height ?? dimensions[idx]?.height,
              });
            }
          });
        }

        if (input.videoFile) {
          const { media: uploaded, canDelete } = await uploadSingleFile(
            input.videoFile,
            setUploadProgress
          );
          if (canDelete && uploaded.publicId) uploadedPublicIds.push(uploaded.publicId);
          if (uploaded?.processingStatus) {
            setVideoProcessingStatus(uploaded.processingStatus);
          }
          if (uploaded?.processingStatus === "FAILED") {
            await cleanupUploadedMedia();
            throw new Error("Le traitement de la vidéo a échoué sur le serveur.");
          }
          if (uploaded?.url) {
            videoDraft = {
              url: uploaded.url,
              publicId: uploaded.publicId,
              width: uploaded.width ?? input.videoMeta?.width,
              height: uploaded.height ?? input.videoMeta?.height,
              posterUrl: uploaded.posterUrl,
              streamUrl: uploaded.streamUrl,
              durationMs: uploaded.durationMs ?? input.videoMeta?.durationMs,
              processingStatus: uploaded.processingStatus,
            };
          }
        }
      }

      const media = buildPlanMediaPayload(photoDrafts, videoDraft);

      setUploadStage("creating");
      const payload: CreatePlanPayload = {
        titre: input.titre,
        description: input.description,
        ville: input.ville,
        categoryIds: input.categoryIds,
        ...(typeof input.showInReels === "boolean" ? { showInReels: input.showInReels } : {}),
        ...(media.length > 0 ? { media } : {}),
        ...(input.latitude != null ? { latitude: input.latitude } : {}),
        ...(input.longitude != null ? { longitude: input.longitude } : {}),
      };

      try {
        const response = await plansApi.create(payload);
        return normalizePlan(unwrapApiData(response.data));
      } catch (err) {
        await cleanupUploadedMedia();
        throw err;
      }
    },
    onSuccess: (data) => {
      toast.success("Plan soumis avec succès ! Il sera visible après validation.");
      const plan = data as Plan;
      if (plan && plan.id && "titre" in plan) {
        const currentUser = useStore.getState().currentUser;
        const enrichedPlan: Plan =
          !plan.author && currentUser ? { ...plan, author: currentUser } : plan;

        queryClient.setQueryData<Plan>(queryKeys.plans.detail(enrichedPlan.id), enrichedPlan);
        queryClient.setQueriesData<Plan[]>({ queryKey: queryKeys.plans.lists }, (old) =>
          Array.isArray(old) ? [enrichedPlan, ...old.filter((p) => p.id !== enrichedPlan.id)] : old
        );
        queryClient.setQueryData<Plan[]>(queryKeys.feed.top, (old) =>
          Array.isArray(old) ? [enrichedPlan, ...old.filter((p) => p.id !== enrichedPlan.id)] : old
        );
        if (enrichedPlan.user_id) {
          queryClient.setQueryData<PublicUserProfile>(
            queryKeys.users.profile(enrichedPlan.user_id),
            (old) => {
              if (!old) return old;
              const existing = old.plans ?? [];
              return {
                ...old,
                plans_count: (old.plans_count ?? existing.length) + 1,
                plans: [enrichedPlan, ...existing.filter((p) => p.id !== enrichedPlan.id)],
              };
            }
          );
        }
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.topInfinite });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommendedInfinite });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.reels });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.mapSearches });
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });

      if (options?.onSuccess) {
        options.onSuccess(data);
      } else {
        router.replace(data.id ? `/${locale}/plans/${data.id}` : `/${locale}/plans`);
      }
    },
    onError: (err) => {
      setUploadStage("idle");
      setUploadProgress(0);
      toast.error(getApiErrorMessage(err, "Erreur lors de la publication. Veuillez réessayer."));
    },
  });

  return {
    ...mutation,
    uploadProgress,
    uploadStage,
    videoProcessingStatus,
  };
}
