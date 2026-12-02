"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { toast } from "sonner";
import { IS_MOCK_MODE, plansApi, unwrapApiData, uploadApi } from "@/lib/api";
import { normalizePlan } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import type { CreatePlanPayload, UploadMediaResponse } from "@/types";

export interface CreatePlanInput {
  titre: string;
  description: string;
  ville: string;
  categoryIds: string[];
  imageFile?: File | null;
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

      let uploadedPublicId: string | null = null;
      const images: string[] = [];
      let videoUrl: string | null = null;

      // Étape 1 : Upload média (backend <= 4 Mo, sinon direct Cloudinary pour les vidéos / gros fichiers)
      const mediaFile = input.imageFile ?? input.videoFile;
      if (mediaFile) {
        setUploadStage("uploading");
        setUploadProgress(0);

        let uploaded: UploadMediaResponse | null = null;

        if (mediaFile.size <= VERCEL_SAFE_UPLOAD_BYTES) {
          try {
            const uploadRes = await uploadApi.uploadMedia(mediaFile, setUploadProgress);
            uploaded = unwrapApiData<UploadMediaResponse>(uploadRes.data);
          } catch (backendUploadErr) {
            // Si le backend refuse (ex: vidéo ou 413/400), bascule sur upload direct Cloudinary
            console.warn("Bascule upload direct Cloudinary:", backendUploadErr);
            setUploadProgress(0);
            uploaded = await uploadApi.uploadDirectToCloudinary(mediaFile, setUploadProgress);
          }
        } else {
          // Vidéos > 4 Mo : upload direct Cloudinary (contourne la limite 4,5 Mo de Vercel)
          uploaded = await uploadApi.uploadDirectToCloudinary(mediaFile, setUploadProgress);
        }

        if (uploaded?.publicId) {
          uploadedPublicId = uploaded.publicId;
        }
        if (input.imageFile && uploaded?.url) {
          images.push(uploaded.url);
        } else if (input.videoFile && uploaded?.url) {
          videoUrl = uploaded.url;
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
        if (uploadedPublicId) {
          uploadApi.deleteMedia([uploadedPublicId]).catch(() => {});
        }
        throw err;
      }
    },
    onSuccess: (data) => {
      toast.success("Plan publié avec succès !");
      queryClient.invalidateQueries({ queryKey: ["plans", "list"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });

      if (options?.onSuccess) {
        options.onSuccess(data);
      } else {
        router.push(`/${locale}/plans/${data.id}`);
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
