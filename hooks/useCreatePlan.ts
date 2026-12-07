"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { toast } from "sonner";
import { IS_MOCK_MODE, plansApi, unwrapApiData, uploadApi } from "@/lib/api";
import { normalizePlan } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import { useStore } from "@/store/useStore";
import type { CreatePlanPayload, Plan, PublicUserProfile, UploadMediaResponse } from "@/types";

export interface CreatePlanInput {
  titre: string;
  description: string;
  ville: string;
  categoryIds: string[];
  imageFile?: File | null;
  imageFiles?: File[];
  videoFile?: File | null;
  latitude?: number | null;
  longitude?: number | null;
}

interface UseCreatePlanOptions {
  onSuccess?: (data: { id: string }) => void;
}

const VERCEL_SAFE_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 Mo (limite Vercel Serverless ~4,5 Mo)

export function useCreatePlan(options?: UseCreatePlanOptions) {
  const router = useRouter();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStage, setUploadStage] = useState<"idle" | "uploading" | "creating">("idle");

  const mutation = useMutation({
    mutationFn: async (input: CreatePlanInput) => {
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
      const images: string[] = [];
      let videoUrl: string | null = null;

      const uploadSingleFile = async (file: File): Promise<UploadMediaResponse | null> => {
        if (file.size <= VERCEL_SAFE_UPLOAD_BYTES) {
          try {
            const uploadRes = await uploadApi.uploadMedia(file, setUploadProgress);
            return unwrapApiData<UploadMediaResponse>(uploadRes.data);
          } catch (backendUploadErr) {
            console.warn("Bascule upload direct Cloudinary:", backendUploadErr);
            setUploadProgress(0);
            return await uploadApi.uploadDirectToCloudinary(file, setUploadProgress);
          }
        }
        return await uploadApi.uploadDirectToCloudinary(file, setUploadProgress);
      };

      const imageQueue =
        input.imageFiles && input.imageFiles.length > 0
          ? input.imageFiles
          : input.imageFile
            ? [input.imageFile]
            : [];

      if (imageQueue.length > 0 || input.videoFile) {
        setUploadStage("uploading");
        setUploadProgress(0);

        for (const imgFile of imageQueue) {
          const uploaded = await uploadSingleFile(imgFile);
          if (uploaded?.publicId) uploadedPublicIds.push(uploaded.publicId);
          if (uploaded?.url) images.push(uploaded.url);
        }

        if (input.videoFile) {
          const uploaded = await uploadSingleFile(input.videoFile);
          if (uploaded?.publicId) uploadedPublicIds.push(uploaded.publicId);
          if (uploaded?.url) videoUrl = uploaded.url;
        }
      }

      // Étape 2 : Création du plan en JSON via POST /api/plans
      setUploadStage("creating");
      const payload: CreatePlanPayload = {
        titre: input.titre,
        description: input.description,
        ville: input.ville,
        categoryIds: input.categoryIds,
        ...(images.length > 0 ? { images } : {}),
        ...(videoUrl ? { videoUrl } : {}),
        ...(input.latitude != null ? { latitude: input.latitude } : {}),
        ...(input.longitude != null ? { longitude: input.longitude } : {}),
      };

      try {
        const response = await plansApi.create(payload);
        return normalizePlan(unwrapApiData(response.data));
      } catch (err) {
        if (uploadedPublicIds.length > 0) {
          uploadApi.deleteMedia(uploadedPublicIds).catch(() => {});
        }
        throw err;
      }
    },
    onSuccess: (data) => {
      toast.success("Plan publié avec succès !");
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
        queryClient.setQueryData<Plan[]>(queryKeys.feed.recommended, (old) =>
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
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists, refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top, refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended, refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.mapSearches, refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all, refetchType: "all" });

      if (options?.onSuccess) {
        options.onSuccess(data);
      } else {
        router.replace(data.id ? `/${locale}/plans/${data.id}` : `/${locale}/plans`);
        router.refresh();
      }
    },
    onError: (error: unknown) => {
      const err = error as {
        code?: string;
        response?: {
          status?: number;
          data?: { message?: string | string[]; error?: { message?: string } };
        };
      };
      console.error("Erreur publication plan:", err.response?.status, err.response?.data ?? error);

      if (err.response?.status === 413) {
        toast.error("Fichier trop volumineux pour le serveur.");
        return;
      }
      if (err.code === "ECONNABORTED") {
        toast.error("Délai d'envoi dépassé. Vérifiez votre connexion.");
        return;
      }

      const rawMsg =
        err.response?.data?.error?.message ?? err.response?.data?.message;
      if (typeof rawMsg === "string" && rawMsg.toLowerCase().includes("upload preset")) {
        toast.error(
          "Preset Cloudinary 'planoka_plans' introuvable ou non 'Unsigned' sur le compte dd4fdhldj. Créez-le dans Cloudinary > Settings > Upload."
        );
        return;
      }
      const message = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors de la publication";
      toast.error(message);
    },
    onSettled: () => {
      setUploadStage("idle");
      setUploadProgress(0);
    },
  });

  return {
    ...mutation,
    uploadProgress,
    uploadStage,
  };
}
