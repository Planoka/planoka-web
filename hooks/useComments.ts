"use client";

import { useQuery, useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { getApiErrorMessage, plansApi, unwrapApiData } from "@/lib/api";
import { extractCommentsArray, normalizeComment } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import { useStore } from "@/store/useStore";
import type { Comment, Plan, PublicUserProfile } from "@/types";

function mapInfinitePages(
  old: InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }> | undefined,
  planId: string,
  apply: (p: Plan) => Plan
) {
  if (!old || !Array.isArray(old.pages)) return old;
  return {
    ...old,
    pages: old.pages.map((page) =>
      Array.isArray(page)
        ? page.map((p) => (p.id === planId ? apply(p) : p))
        : { ...page, items: page.items.map((p) => (p.id === planId ? apply(p) : p)) }
    ),
  };
}

function bumpPlanCommentCount(
  queryClient: ReturnType<typeof useQueryClient>,
  planId: string,
  delta: number
) {
  const apply = (p: Plan): Plan => ({
    ...p,
    comments_count: Math.max(0, (p.comments_count ?? 0) + delta),
  });

  const detail = queryClient.getQueryData<Plan>(queryKeys.plans.detail(planId));
  if (detail) {
    queryClient.setQueryData<Plan>(queryKeys.plans.detail(planId), apply(detail));
  }
  queryClient.setQueriesData<Plan[]>({ queryKey: queryKeys.plans.lists }, (old) =>
    Array.isArray(old) ? old.map((p) => (p.id === planId ? apply(p) : p)) : old
  );
  queryClient.setQueriesData<Plan[]>({ queryKey: queryKeys.plans.mapSearches }, (old) =>
    Array.isArray(old) ? old.map((p) => (p.id === planId ? apply(p) : p)) : old
  );
  queryClient.setQueryData<Plan[]>(queryKeys.feed.top, (old) =>
    Array.isArray(old) ? old.map((p) => (p.id === planId ? apply(p) : p)) : old
  );
  queryClient.setQueryData<
    InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }>
  >(queryKeys.feed.topInfinite, (old) => mapInfinitePages(old, planId, apply));
  queryClient.setQueryData<Plan[]>(queryKeys.feed.recommended, (old) =>
    Array.isArray(old) ? old.map((p) => (p.id === planId ? apply(p) : p)) : old
  );
  queryClient.setQueryData<
    InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }>
  >(queryKeys.feed.recommendedInfinite, (old) => mapInfinitePages(old, planId, apply));
  queryClient.setQueriesData<PublicUserProfile>({ queryKey: queryKeys.users.all }, (old) => {
    if (!old || !Array.isArray(old.plans)) return old;
    return {
      ...old,
      plans: old.plans.map((p) => (p.id === planId ? apply(p) : p)),
    };
  });
}

function invalidateCommentCaches(queryClient: ReturnType<typeof useQueryClient>, planId: string) {
  queryClient.invalidateQueries({ queryKey: queryKeys.plans.comments(planId) });
  queryClient.invalidateQueries({
    queryKey: queryKeys.plans.detail(planId),
    refetchType: "none",
  });
}

export function useComments(planId: string) {
  return useQuery<Comment[]>({
    queryKey: queryKeys.plans.comments(planId),
    queryFn: async () => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        await new Promise((resolve) => setTimeout(resolve, 300));
        const { getCommentsByPlanId } = await import("@/lib/mock-data");
        return getCommentsByPlanId(planId);
      }
      const { data } = await plansApi.getComments(planId);
      return extractCommentsArray(data);
    },
    enabled: !!planId,
    staleTime: 1000 * 30,
    refetchInterval: process.env.NEXT_PUBLIC_USE_MOCK === "true" ? false : 1000 * 45,
    refetchIntervalInBackground: false,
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
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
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
    onMutate: async ({ contenu, parent_id }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.plans.comments(planId) });
      const previousComments = queryClient.getQueryData<Comment[]>(queryKeys.plans.comments(planId));
      const currentUser = useStore.getState().currentUser;

      const optimisticComment: Comment = {
        id: `temp-${Date.now()}`,
        plan_id: planId,
        user_id: currentUser?.id ?? "me",
        parent_id: parent_id ?? null,
        contenu,
        created_at: new Date().toISOString(),
        author: currentUser ?? undefined,
        replies: [],
      };

      queryClient.setQueryData<Comment[]>(queryKeys.plans.comments(planId), (old = []) => {
        if (parent_id) {
          return old.map((c) =>
            c.id === parent_id
              ? { ...c, replies: [...(c.replies ?? []), optimisticComment] }
              : c
          );
        }
        return [optimisticComment, ...old];
      });
      bumpPlanCommentCount(queryClient, planId, 1);

      return { previousComments };
    },
    onSuccess: (createdComment, vars) => {
      queryClient.setQueryData<Comment[]>(queryKeys.plans.comments(planId), (old = []) => {
        if (vars.parent_id) {
          return old.map((c) =>
            c.id === vars.parent_id
              ? {
                  ...c,
                  replies: (c.replies ?? []).map((r) =>
                    r.id.startsWith("temp-") ? createdComment : r
                  ),
                }
              : c
          );
        }
        const replaced = old.map((c) => (c.id.startsWith("temp-") ? createdComment : c));
        return replaced.some((c) => c.id === createdComment.id)
          ? replaced
          : [createdComment, ...replaced];
      });
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previousComments) {
        queryClient.setQueryData(queryKeys.plans.comments(planId), ctx.previousComments);
      }
      bumpPlanCommentCount(queryClient, planId, -1);
      notify.errorMessage(getApiErrorMessage(err, "Impossible d'ajouter le commentaire."));
    },
    onSettled: () => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") return;
      invalidateCommentCaches(queryClient, planId);
    },
  });
}

export function useDeleteComment(planId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (commentId: string) => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return { success: true };
      }
      const { data } = await plansApi.deleteComment(planId, commentId);
      return unwrapApiData(data);
    },
    onMutate: async (commentId: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.plans.comments(planId) });
      const previousComments = queryClient.getQueryData<Comment[]>(queryKeys.plans.comments(planId));

      queryClient.setQueryData<Comment[]>(queryKeys.plans.comments(planId), (old = []) =>
        old
          .filter((c) => c.id !== commentId)
          .map((c) => ({
            ...c,
            replies: c.replies?.filter((r) => r.id !== commentId),
          }))
      );
      bumpPlanCommentCount(queryClient, planId, -1);

      return { previousComments };
    },
    onSuccess: () => {
      notify.success("commentDeleted");
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.previousComments) {
        queryClient.setQueryData(queryKeys.plans.comments(planId), ctx.previousComments);
      }
      bumpPlanCommentCount(queryClient, planId, 1);
      notify.error("commentDeleteFailed");
    },
    onSettled: () => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") return;
      invalidateCommentCaches(queryClient, planId);
    },
  });
}
