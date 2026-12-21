"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { notify, resolveToastMessage } from "@/lib/notify";
import { getApiErrorMessage, IS_MOCK_MODE, plansApi, unwrapApiData, uploadApi } from "@/lib/api";
import { normalizePlan } from "@/lib/api-adapters";
import { compressImageForUpload } from "@/lib/image-compression";
import { buildPlanMediaPayload, type UploadedMediaDraft } from "@/lib/media-builder";
import { queryKeys } from "@/lib/queryKeys";
import { useStore } from "@/store/useStore";
import type { DetachedUploadBatch } from "@/store/useUploadManager";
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
  budget?: string;
  whatsapp?: string;
  categoryIds: string[];
  showInReels?: boolean;
  imageFiles?: File[];
  videoFile?: File | null;
  preuploadedPhotos?: UploadedMediaDraft[];
  preuploadedVideo?: UploadedMediaDraft | null;
  uploadBatch?: DetachedUploadBatch;
  videoMeta?: { width?: number; height?: number; durationMs?: number } | null;
  latitude?: number | null;
  longitude?: number | null;
  musicTrackId?: string | null;
  musicTitle?: string | null;
  musicArtist?: string | null;
  musicArtworkUrl?: string | null;
  musicStartSec?: number;
  muteVideoAudio?: boolean;
  onProgress?: (percent: number, stage: "uploading" | "creating") => void;
}

interface UseCreatePlanOptions {
  onSuccess?: (data: { id: string }) => void;
  suppressToasts?: boolean;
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
      input.onProgress?.(100, "creating");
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
          notify.errorMessage(
            `${resolveToastMessage("planPublishFailed")} (${getApiErrorMessage(cleanupError)})`
          );
        }
      };

      const uploadSingleFile = async (
        file: File,
        onProgress?: (percent: number) => void
      ): Promise<{ media: UploadMediaResponse; canDelete: boolean }> => {
        return {
          media: await uploadApi.uploadDirectToCloudinary(file, onProgress),
          canDelete: true,
        };
      };

      const hasPreuploaded =
        (input.preuploadedPhotos && input.preuploadedPhotos.length > 0) ||
        Boolean(input.preuploadedVideo);

      if (hasPreuploaded) {
        if (input.preuploadedPhotos?.length) {
          photoDrafts.push(...input.preuploadedPhotos);
          input.preuploadedPhotos.forEach((p) => {
            if (p.publicId) uploadedPublicIds.push(p.publicId);
          });
        }
        if (input.preuploadedVideo) {
          videoDraft = input.preuploadedVideo;
          if (input.preuploadedVideo.publicId) {
            uploadedPublicIds.push(input.preuploadedVideo.publicId);
          }
        }
      } else if (input.uploadBatch?.hasItems) {
        setUploadStage("uploading");
        const initialPct = input.uploadBatch.getCurrentProgress();
        setUploadProgress(initialPct);
        input.onProgress?.(initialPct, "uploading");
        const unsubscribe = input.uploadBatch.subscribeProgress((pct) => {
          setUploadProgress(pct);
          input.onProgress?.(pct, "uploading");
        });
        try {
          const ready = await input.uploadBatch.awaitAllReady();
          if (ready.photos.length > 0) {
            photoDrafts.push(...ready.photos);
            ready.photos.forEach((p) => {
              if (p.publicId) uploadedPublicIds.push(p.publicId);
            });
          }
          if (ready.video) {
            videoDraft = ready.video;
            if (ready.video.publicId) {
              uploadedPublicIds.push(ready.video.publicId);
            }
          }
        } finally {
          unsubscribe();
        }
      } else {
        const imageQueue = input.imageFiles ?? [];
        if (imageQueue.length > 0 && input.videoFile) {
          throw new Error("Un plan contient soit une vidéo, soit des photos, jamais les deux.");
        }

        if (imageQueue.length > 0 || input.videoFile) {
          setUploadStage("uploading");
          setUploadProgress(0);
          input.onProgress?.(0, "uploading");

          if (imageQueue.length > 0) {
            const compressedImages = await Promise.all(
              imageQueue.map((img) => compressImageForUpload(img, 1600, 0.82))
            );
            const dimensions = await Promise.all(compressedImages.map((f) => getImageDimensions(f)));
            const progresses = new Array<number>(compressedImages.length).fill(0);
            const updateAggregateProgress = () => {
              const sum = progresses.reduce((a, b) => a + b, 0);
              const pct = Math.round(sum / compressedImages.length);
              setUploadProgress(pct);
              input.onProgress?.(pct, "uploading");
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
              (pct) => {
                setUploadProgress(pct);
                input.onProgress?.(pct, "uploading");
              }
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
      }

      const media = buildPlanMediaPayload(photoDrafts, videoDraft);

      setUploadStage("creating");
      input.onProgress?.(100, "creating");
      const payload: CreatePlanPayload = {
        titre: input.titre,
        description: input.description,
        ville: input.ville,
        ...(input.budget ? { budget: input.budget } : {}),
        ...(input.whatsapp ? { whatsapp: input.whatsapp } : {}),
        categoryIds: input.categoryIds,
        ...(typeof input.showInReels === "boolean" ? { showInReels: input.showInReels } : {}),
        ...(media.length > 0 ? { media } : {}),
        ...(input.latitude != null ? { latitude: input.latitude } : {}),
        ...(input.longitude != null ? { longitude: input.longitude } : {}),
        ...(input.musicTrackId ? { musicTrackId: input.musicTrackId } : {}),
        ...(input.musicTitle ? { musicTitle: input.musicTitle } : {}),
        ...(input.musicArtist ? { musicArtist: input.musicArtist } : {}),
        ...(input.musicArtworkUrl ? { musicArtworkUrl: input.musicArtworkUrl } : {}),
        ...(typeof input.musicStartSec === "number" ? { musicStartSec: input.musicStartSec } : {}),
        ...(typeof input.muteVideoAudio === "boolean"
          ? { muteVideoAudio: input.muteVideoAudio }
          : {}),
      };

      try {
        const response = await plansApi.create(payload);
        input.uploadBatch?.cleanup();
        return normalizePlan(unwrapApiData(response.data));
      } catch (err) {
        await cleanupUploadedMedia();
        throw err;
      }
    },
    onSuccess: (data) => {
      if (!options?.suppressToasts) {
        notify.success("planPublished");
      }
      const plan = data as Plan;
      if (plan && plan.id && "titre" in plan) {
        const currentUser = useStore.getState().currentUser;
        const enrichedPlan: Plan =
          !plan.author && currentUser ? { ...plan, author: currentUser } : plan;

        queryClient.setQueryData<Plan>(queryKeys.plans.detail(enrichedPlan.id), enrichedPlan);
        if (enrichedPlan.status === "active") {
          const prependToInfiniteFeed = (key: readonly unknown[]) => {
            queryClient.setQueryData<{
              pages: Array<{ items: Plan[]; nextCursor: string | null; hasMore: boolean }>;
              pageParams: Array<string | undefined>;
            }>(key, (old) => {
              if (!old || !Array.isArray(old.pages) || old.pages.length === 0) return old;
              const first = old.pages[0];
              if (!first || !Array.isArray(first.items)) return old;
              if (first.items.some((p) => p.id === enrichedPlan.id)) return old;
              return {
                ...old,
                pages: [
                  { ...first, items: [enrichedPlan, ...first.items] },
                  ...old.pages.slice(1),
                ],
              };
            });
          };
          prependToInfiniteFeed(queryKeys.feed.recommendedInfinite);
          prependToInfiniteFeed(queryKeys.feed.topInfinite);
        }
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
      } else if (!options?.suppressToasts) {
        router.replace(data.id ? `/${locale}/plans/${data.id}` : `/${locale}/plans`);
      }
    },
    onError: (err) => {
      setUploadStage("idle");
      setUploadProgress(0);
      if (!options?.suppressToasts) {
        notify.errorMessage(getApiErrorMessage(err, resolveToastMessage("planPublishFailed")));
      }
    },
  });

  return {
    ...mutation,
    uploadProgress,
    uploadStage,
    videoProcessingStatus,
  };
}
