"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IS_MOCK_MODE, plansApi, unwrapApiData } from "@/lib/api";
import { extractCommentsArray, normalizeComment } from "@/lib/api-adapters";
import { getCommentsByPlanId } from "@/lib/mock-data";
import { queryKeys } from "@/lib/queryKeys";
import type { Comment } from "@/types";

export function useComments(planId: string) {
  return useQuery<Comment[]>({
    queryKey: queryKeys.plans.comments(planId),
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        await new Promise((resolve) => setTimeout(resolve, 300));
        return getCommentsByPlanId(planId);
      }
      const { data } = await plansApi.getComments(planId);
      return extractCommentsArray(data);
    },
    enabled: !!planId,
  });
}

export function useAddComment(planId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      contenu,
      parent_id,
    }: {
      contenu: string;
      parent_id?: string | null;
    }): Promise<Comment> => {
      if (IS_MOCK_MODE) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        return {
          id: `cmt-${Date.now()}`,
          plan_id: planId,
          user_id: "user-current",
          parent_id: parent_id ?? null,
          contenu,
          created_at: new Date().toISOString(),
          author: {
            id: "user-current",
            clerk_id: "clerk_current",
            nom: "Vous",
            email: "vous@example.com",
            avatar_url: "",
            role: "user",
            langue: "fr",
            theme: "system",
            ville: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        };
      }
      const { data } = await plansApi.addComment(planId, contenu, parent_id);
      return normalizeComment(unwrapApiData(data));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.comments(planId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.detail(planId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
    },
    onError: () => {
      toast.error("Impossible d'ajouter le commentaire.");
    },
  });
}

export function useDeleteComment(planId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (commentId: string) => {
      if (IS_MOCK_MODE) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return { success: true };
      }
      const { data } = await plansApi.deleteComment(planId, commentId);
      return unwrapApiData(data);
    },
    onSuccess: () => {
      toast.success("Commentaire supprimé.");
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.comments(planId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.detail(planId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
    },
    onError: () => {
      toast.error("Impossible de supprimer le commentaire.");
    },
  });
}
