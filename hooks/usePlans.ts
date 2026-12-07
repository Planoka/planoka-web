"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IS_MOCK_MODE, plansApi, unwrapApiData } from "@/lib/api";
import { extractPlansArray, normalizePlan } from "@/lib/api-adapters";
import { getPlansWithDetails } from "@/lib/mock-data";
import { queryKeys } from "@/lib/queryKeys";
import { useStore } from "@/store/useStore";
import type { Plan, ReportReason, UpdatePlanPayload } from "@/types";

function mapPlanList(list: Plan[] | undefined, id: string, updater: (p: Plan) => Plan): Plan[] | undefined {
  if (!Array.isArray(list)) return list;
  return list.map((p) => (p.id === id ? updater(p) : p));
}

export function usePlans(categoryId?: string | null) {
  return useQuery<Plan[]>({
    queryKey: queryKeys.plans.all({ categoryId: categoryId ?? null }),
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        if (categoryId) {
          return getPlansWithDetails().filter(
            (p) => p.categorie_id === categoryId || p.categories?.some((c) => c.id === categoryId)
          );
        }
        return getPlansWithDetails();
      }
      const filters: Record<string, string | number | undefined> = { limit: 100 };
      if (categoryId) filters.categoryId = categoryId;
      const { data } = await plansApi.getAll(filters);
      return extractPlansArray(data);
    },
  });
}

export function useMapSearchPlans(params?: {
  ville?: string;
  categoryId?: string;
  q?: string;
}) {
  return useQuery<Plan[]>({
    queryKey: queryKeys.plans.mapSearch(params),
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        let plans = getPlansWithDetails().filter(
          (p) => p.latitude != null && p.longitude != null
        );
        if (params?.categoryId && params.categoryId !== "all") {
          plans = plans.filter((p) => p.categorie_id === params.categoryId);
        }
        if (params?.ville) {
          const v = params.ville.toLowerCase();
          plans = plans.filter((p) => p.ville.toLowerCase().includes(v));
        }
        return plans;
      }
      const { data } = await plansApi.mapSearch(params ?? {});
      return extractPlansArray(data);
    },
  });
}

export function usePlan(id: string) {
  return useQuery<Plan>({
    queryKey: queryKeys.plans.detail(id),
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        await new Promise((resolve) => setTimeout(resolve, 300));
        const plan = getPlansWithDetails().find((p) => p.id === id);
        if (!plan) throw new Error("Plan not found");
        return plan;
      }
      const { data } = await plansApi.getById(id);
      return normalizePlan(unwrapApiData(data));
    },
    enabled: !!id,
  });
}

export function useBoostPlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (IS_MOCK_MODE) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return { success: true };
      }
      const { data } = await plansApi.boost(id);
      return unwrapApiData(data);
    },
    onMutate: async (id: string) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.plans.detail(id) }),
        queryClient.cancelQueries({ queryKey: queryKeys.plans.lists }),
        queryClient.cancelQueries({ queryKey: queryKeys.feed.top }),
        queryClient.cancelQueries({ queryKey: queryKeys.feed.recommended }),
      ]);

      const previousDetail = queryClient.getQueryData<Plan>(queryKeys.plans.detail(id));
      const previousLists = queryClient.getQueriesData<Plan[]>({ queryKey: queryKeys.plans.lists });
      const previousFeedTop = queryClient.getQueryData<Plan[]>(queryKeys.feed.top);
      const previousFeedRec = queryClient.getQueryData<Plan[]>(queryKeys.feed.recommended);

      const toggleLike = (p: Plan): Plan => {
        const nextBoosted = !p.is_boosted;
        return {
          ...p,
          is_boosted: nextBoosted,
          boosts_count: Math.max(0, p.boosts_count + (nextBoosted ? 1 : -1)),
        };
      };

      if (previousDetail) {
        queryClient.setQueryData<Plan>(queryKeys.plans.detail(id), toggleLike(previousDetail));
      }
      queryClient.setQueriesData<Plan[]>({ queryKey: queryKeys.plans.lists }, (old) =>
        mapPlanList(old, id, toggleLike)
      );
      if (previousFeedTop) {
        queryClient.setQueryData<Plan[]>(queryKeys.feed.top, (old) =>
          mapPlanList(old, id, toggleLike)
        );
      }
      if (previousFeedRec) {
        queryClient.setQueryData<Plan[]>(queryKeys.feed.recommended, (old) =>
          mapPlanList(old, id, toggleLike)
        );
      }

      return { previousDetail, previousLists, previousFeedTop, previousFeedRec };
    },
    onError: (_err, id, context) => {
      if (context?.previousDetail) {
        queryClient.setQueryData(queryKeys.plans.detail(id), context.previousDetail);
      }
      context?.previousLists?.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
      if (context?.previousFeedTop) {
        queryClient.setQueryData(queryKeys.feed.top, context.previousFeedTop);
      }
      if (context?.previousFeedRec) {
        queryClient.setQueryData(queryKeys.feed.recommended, context.previousFeedRec);
      }
      toast.error("Impossible d'enregistrer le j'aime sur ce plan.");
    },
    onSettled: (_data, _err, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.detail(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.mapSearches });
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
  });
}

export function useFavoritePlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (IS_MOCK_MODE) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return { success: true };
      }
      const { data } = await plansApi.favorite(id);
      return unwrapApiData(data);
    },
    onMutate: async (id: string) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.plans.detail(id) }),
        queryClient.cancelQueries({ queryKey: queryKeys.plans.lists }),
        queryClient.cancelQueries({ queryKey: queryKeys.auth.favorites }),
        queryClient.cancelQueries({ queryKey: queryKeys.feed.top }),
        queryClient.cancelQueries({ queryKey: queryKeys.feed.recommended }),
      ]);

      const previousDetail = queryClient.getQueryData<Plan>(queryKeys.plans.detail(id));
      const previousLists = queryClient.getQueriesData<Plan[]>({ queryKey: queryKeys.plans.lists });
      const previousFavorites = queryClient.getQueryData<Plan[]>(queryKeys.auth.favorites);
      const previousFeedTop = queryClient.getQueryData<Plan[]>(queryKeys.feed.top);
      const previousFeedRec = queryClient.getQueryData<Plan[]>(queryKeys.feed.recommended);
      const previousStoreFavs = [...useStore.getState().favorites];

      const isCurrentlyFav =
        previousDetail?.is_favorited ??
        previousStoreFavs.includes(id) ??
        Boolean(previousFavorites?.some((p) => p.id === id));
      const nextFav = !isCurrentlyFav;

      if (nextFav) {
        useStore.getState().addFavorite(id);
      } else {
        useStore.getState().removeFavorite(id);
      }

      const toggleFav = (p: Plan): Plan => ({
        ...p,
        is_favorited: nextFav,
        favorites_count:
          p.favorites_count != null
            ? Math.max(0, p.favorites_count + (nextFav ? 1 : -1))
            : undefined,
      });

      if (previousDetail) {
        queryClient.setQueryData<Plan>(queryKeys.plans.detail(id), toggleFav(previousDetail));
      }
      queryClient.setQueriesData<Plan[]>({ queryKey: queryKeys.plans.lists }, (old) =>
        mapPlanList(old, id, toggleFav)
      );
      if (previousFeedTop) {
        queryClient.setQueryData<Plan[]>(queryKeys.feed.top, (old) =>
          mapPlanList(old, id, toggleFav)
        );
      }
      if (previousFeedRec) {
        queryClient.setQueryData<Plan[]>(queryKeys.feed.recommended, (old) =>
          mapPlanList(old, id, toggleFav)
        );
      }
      if (previousFavorites && !nextFav) {
        queryClient.setQueryData<Plan[]>(
          queryKeys.auth.favorites,
          previousFavorites.filter((p) => p.id !== id)
        );
      }

      return {
        previousDetail,
        previousLists,
        previousFavorites,
        previousFeedTop,
        previousFeedRec,
        previousStoreFavs,
      };
    },
    onError: (_err, id, context) => {
      if (context?.previousStoreFavs) {
        useStore.getState().setFavorites(context.previousStoreFavs);
      }
      if (context?.previousDetail) {
        queryClient.setQueryData(queryKeys.plans.detail(id), context.previousDetail);
      }
      context?.previousLists?.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
      if (context?.previousFavorites) {
        queryClient.setQueryData(queryKeys.auth.favorites, context.previousFavorites);
      }
      if (context?.previousFeedTop) {
        queryClient.setQueryData(queryKeys.feed.top, context.previousFeedTop);
      }
      if (context?.previousFeedRec) {
        queryClient.setQueryData(queryKeys.feed.recommended, context.previousFeedRec);
      }
      toast.error("Impossible de modifier les favoris.");
    },
    onSettled: (_data, _err, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.favorites });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.detail(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.mapSearches });
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
  });
}

export function useSharePlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (IS_MOCK_MODE) {
        return { success: true };
      }
      const { data } = await plansApi.share(id);
      return unwrapApiData(data);
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.detail(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
  });
}

export function useReportPlan() {
  return useMutation({
    mutationFn: async ({
      id,
      raison,
      description,
    }: {
      id: string;
      raison: ReportReason;
      description?: string;
    }) => {
      if (IS_MOCK_MODE) {
        await new Promise((r) => setTimeout(r, 300));
        return { success: true };
      }
      const { data } = await plansApi.report(id, raison, description);
      return unwrapApiData(data);
    },
    onError: () => {
      toast.error("Impossible d'envoyer le signalement.");
    },
  });
}

export function useUpdatePlan(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: UpdatePlanPayload) => {
      if (IS_MOCK_MODE) {
        await new Promise((r) => setTimeout(r, 300));
        return null;
      }
      const { data } = await plansApi.update(id, payload);
      return normalizePlan(unwrapApiData(data));
    },
    onSuccess: () => {
      toast.success("Plan mis à jour.");
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.detail(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.mapSearches });
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.favorites });
    },
    onError: () => {
      toast.error("Impossible de modifier ce plan.");
    },
  });
}

export function useDeletePlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (IS_MOCK_MODE) {
        await new Promise((r) => setTimeout(r, 300));
        return { success: true };
      }
      const { data } = await plansApi.delete(id);
      return unwrapApiData(data);
    },
    onSuccess: (_data, id) => {
      toast.success("Plan supprimé.");
      useStore.getState().removeFavorite(id);
      queryClient.removeQueries({ queryKey: queryKeys.plans.detail(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.mapSearches });
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.favorites });
    },
    onError: () => {
      toast.error("Impossible de supprimer ce plan.");
    },
  });
}
