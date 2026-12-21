"use client";

import { keepPreviousData, useQuery, useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { plansApi, unwrapApiData } from "@/lib/api";
import { extractPlansArray, normalizePlan } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import { useStore } from "@/store/useStore";
import type { Plan, PublicUserProfile, ReportReason, UpdatePlanPayload } from "@/types";

function removePlanFromInfinitePages(
  data: InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }> | undefined,
  id: string
): InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }> | undefined {
  if (!data || !Array.isArray(data.pages)) return data;
  return {
    ...data,
    pages: data.pages.map((page) =>
      Array.isArray(page)
        ? page.filter((p) => p.id !== id)
        : { ...page, items: page.items.filter((p) => p.id !== id) }
    ),
  };
}

function mapPlanList(
  list: Plan[] | undefined,
  id: string,
  updater: (p: Plan) => Plan
): Plan[] | undefined {
  if (!Array.isArray(list)) return list;
  return list.map((p) => (p.id === id ? updater(p) : p));
}

function mapInfinitePlanPages(
  data: InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }> | undefined,
  id: string,
  updater: (p: Plan) => Plan
): InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }> | undefined {
  if (!data || !Array.isArray(data.pages)) return data;
  return {
    ...data,
    pages: data.pages.map((page) =>
      Array.isArray(page)
        ? page.map((p) => (p.id === id ? updater(p) : p))
        : { ...page, items: page.items.map((p) => (p.id === id ? updater(p) : p)) }
    ),
  };
}

function updatePlanEverywhere(
  queryClient: ReturnType<typeof useQueryClient>,
  id: string,
  updater: (p: Plan) => Plan
) {
  const detail = queryClient.getQueryData<Plan>(queryKeys.plans.detail(id));
  if (detail) {
    queryClient.setQueryData<Plan>(queryKeys.plans.detail(id), updater(detail));
  }
  queryClient.setQueriesData<Plan[]>({ queryKey: queryKeys.plans.lists }, (old) =>
    mapPlanList(old, id, updater)
  );
  queryClient.setQueriesData<Plan[]>({ queryKey: queryKeys.plans.mapSearches }, (old) =>
    mapPlanList(old, id, updater)
  );
  queryClient.setQueryData<Plan[]>(queryKeys.feed.top, (old) => mapPlanList(old, id, updater));
  queryClient.setQueryData<
    InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }>
  >(queryKeys.feed.topInfinite, (old) => mapInfinitePlanPages(old, id, updater));
  queryClient.setQueryData<Plan[]>(queryKeys.feed.recommended, (old) =>
    mapPlanList(old, id, updater)
  );
  queryClient.setQueryData<
    InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }>
  >(queryKeys.feed.recommendedInfinite, (old) => mapInfinitePlanPages(old, id, updater));
  queryClient.setQueriesData<PublicUserProfile>({ queryKey: queryKeys.users.all }, (old) => {
    if (!old || !Array.isArray(old.plans)) return old;
    return { ...old, plans: mapPlanList(old.plans, id, updater) };
  });
}

function invalidateActivePlanCaches(queryClient: ReturnType<typeof useQueryClient>, id?: string) {
  if (id) {
    queryClient.invalidateQueries({ queryKey: queryKeys.plans.detail(id) });
  }
  queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists });
  queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
  queryClient.invalidateQueries({ queryKey: queryKeys.feed.topInfinite });
  queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
  queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommendedInfinite });
  queryClient.invalidateQueries({ queryKey: queryKeys.feed.reels });
  queryClient.invalidateQueries({ queryKey: queryKeys.plans.mapSearches });
  queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.auth.favorites });
}

export interface UsePlansOptions {
  categoryId?: string | null;
  userId?: string | null;
  favoritedBy?: string | null;
  boostedBy?: string | null;
  ville?: string;
  search?: string;
  page?: number;
  limit?: number;
  enabled?: boolean;
}

export function usePlans(
  categoryIdOrOptions?: string | null | UsePlansOptions,
  limitArg = 20
) {
  const opts: UsePlansOptions =
    typeof categoryIdOrOptions === "object" && categoryIdOrOptions !== null
      ? categoryIdOrOptions
      : { categoryId: categoryIdOrOptions ?? null, limit: limitArg };

  const categoryId = opts.categoryId ?? null;
  const userId = opts.userId ?? null;
  const favoritedBy = opts.favoritedBy ?? null;
  const boostedBy = opts.boostedBy ?? null;
  const limit = Math.min(Math.max(opts.limit ?? limitArg, 1), 50);
  const enabled = opts.enabled ?? true;

  return useQuery<Plan[]>({
    queryKey: queryKeys.plans.all({
      categoryId,
      userId,
      favoritedBy,
      boostedBy,
      ville: opts.ville,
      search: opts.search,
      page: opts.page,
      limit,
    }),
    queryFn: async () => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        await new Promise((resolve) => setTimeout(resolve, 400));
        const { getPlansWithDetails } = await import("@/lib/mock-data");
        let list = getPlansWithDetails();
        if (categoryId) {
          list = list.filter(
            (p) => p.categorie_id === categoryId || p.categories?.some((c) => c.id === categoryId)
          );
        }
        if (userId) {
          list = list.filter((p) => p.user_id === userId);
        }
        if (boostedBy) {
          list = list.filter((p) => Boolean(p.is_boosted));
        }
        return list;
      }
      const filters: Record<string, string | number | undefined> = {
        page: opts.page ?? 1,
        limit,
      };
      if (categoryId) filters.categoryId = categoryId;
      if (userId) filters.userId = userId;
      if (favoritedBy) filters.favoritedBy = favoritedBy;
      if (boostedBy) filters.boostedBy = boostedBy;
      if (opts.ville) filters.ville = opts.ville;
      if (opts.search) filters.search = opts.search;
      const { data } = await plansApi.getAll(filters);
      return extractPlansArray(data);
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 2,
    refetchInterval: false,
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
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        const { getPlansWithDetails } = await import("@/lib/mock-data");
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
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 2,
    refetchInterval: false,
  });
}

export function usePlan(id: string) {
  return useQuery<Plan>({
    queryKey: queryKeys.plans.detail(id),
    queryFn: async () => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        await new Promise((resolve) => setTimeout(resolve, 300));
        const { getPlansWithDetails } = await import("@/lib/mock-data");
        const plan = getPlansWithDetails().find((p) => p.id === id);
        if (!plan) throw new Error("Plan not found");
        return plan;
      }
      const { data } = await plansApi.getById(id);
      return normalizePlan(unwrapApiData(data));
    },
    enabled: !!id,
    staleTime: 1000 * 60,
    refetchInterval: false,
  });
}

export function useBoostPlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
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
      const previousMapSearches = queryClient.getQueriesData<Plan[]>({
        queryKey: queryKeys.plans.mapSearches,
      });
      const previousFeedTop = queryClient.getQueryData<Plan[]>(queryKeys.feed.top);
      const previousFeedRec = queryClient.getQueryData<Plan[]>(queryKeys.feed.recommended);
      const previousUsers = queryClient.getQueriesData<PublicUserProfile>({
        queryKey: queryKeys.users.all,
      });

      const toggleLike = (p: Plan): Plan => {
        const nextBoosted = !p.is_boosted;
        return {
          ...p,
          is_boosted: nextBoosted,
          boosts_count: Math.max(0, p.boosts_count + (nextBoosted ? 1 : -1)),
        };
      };

      updatePlanEverywhere(queryClient, id, toggleLike);

      return {
        previousDetail,
        previousLists,
        previousMapSearches,
        previousFeedTop,
        previousFeedRec,
        previousUsers,
      };
    },
    onError: (_err, id, context) => {
      if (context?.previousDetail) {
        queryClient.setQueryData(queryKeys.plans.detail(id), context.previousDetail);
      }
      context?.previousLists?.forEach(([key, data]) => queryClient.setQueryData(key, data));
      context?.previousMapSearches?.forEach(([key, data]) => queryClient.setQueryData(key, data));
      if (context?.previousFeedTop) {
        queryClient.setQueryData(queryKeys.feed.top, context.previousFeedTop);
      }
      if (context?.previousFeedRec) {
        queryClient.setQueryData(queryKeys.feed.recommended, context.previousFeedRec);
      }
      context?.previousUsers?.forEach(([key, data]) => queryClient.setQueryData(key, data));
      notify.error("likeError");
    },
    onSettled: (_data, _err, id) => {
      // Optimistic update déjà appliqué partout ; on marque juste le détail stale sans rafale réseau
      queryClient.invalidateQueries({
        queryKey: queryKeys.plans.detail(id),
        refetchType: "none",
      });
    },
  });
}

export function useFavoritePlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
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
      const previousMapSearches = queryClient.getQueriesData<Plan[]>({
        queryKey: queryKeys.plans.mapSearches,
      });
      const previousFavorites = queryClient.getQueryData<Plan[]>(queryKeys.auth.favorites);
      const previousFeedTop = queryClient.getQueryData<Plan[]>(queryKeys.feed.top);
      const previousFeedRec = queryClient.getQueryData<Plan[]>(queryKeys.feed.recommended);
      const previousUsers = queryClient.getQueriesData<PublicUserProfile>({
        queryKey: queryKeys.users.all,
      });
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

      updatePlanEverywhere(queryClient, id, toggleFav);

      const sourcePlan =
        previousDetail ??
        previousLists.flatMap(([, list]) => (Array.isArray(list) ? list : [])).find((p) => p.id === id) ??
        previousFeedTop?.find((p) => p.id === id) ??
        previousFeedRec?.find((p) => p.id === id);

      if (previousFavorites) {
        if (!nextFav) {
          queryClient.setQueryData<Plan[]>(
            queryKeys.auth.favorites,
            previousFavorites.filter((p) => p.id !== id)
          );
        } else if (sourcePlan && !previousFavorites.some((p) => p.id === id)) {
          queryClient.setQueryData<Plan[]>(queryKeys.auth.favorites, [
            toggleFav(sourcePlan),
            ...previousFavorites,
          ]);
        }
      }

      return {
        previousDetail,
        previousLists,
        previousMapSearches,
        previousFavorites,
        previousFeedTop,
        previousFeedRec,
        previousUsers,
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
      context?.previousLists?.forEach(([key, data]) => queryClient.setQueryData(key, data));
      context?.previousMapSearches?.forEach(([key, data]) => queryClient.setQueryData(key, data));
      if (context?.previousFavorites) {
        queryClient.setQueryData(queryKeys.auth.favorites, context.previousFavorites);
      }
      if (context?.previousFeedTop) {
        queryClient.setQueryData(queryKeys.feed.top, context.previousFeedTop);
      }
      if (context?.previousFeedRec) {
        queryClient.setQueryData(queryKeys.feed.recommended, context.previousFeedRec);
      }
      context?.previousUsers?.forEach(([key, data]) => queryClient.setQueryData(key, data));
      notify.error("favoriteError");
    },
    onSettled: (_data, _err, id) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.plans.detail(id),
        refetchType: "none",
      });
    },
  });
}

export function useSharePlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        return { success: true };
      }
      const { data } = await plansApi.share(id);
      return unwrapApiData(data);
    },
    onMutate: async (id: string) => {
      updatePlanEverywhere(queryClient, id, (p) => ({
        ...p,
        shares_count: (p.shares_count ?? 0) + 1,
      }));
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
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        await new Promise((r) => setTimeout(r, 300));
        return { success: true };
      }
      const { data } = await plansApi.report(id, raison, description);
      return unwrapApiData(data);
    },
    onError: () => {
      notify.error("reportFailed");
    },
  });
}

export function useUpdatePlan(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: UpdatePlanPayload) => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        await new Promise((r) => setTimeout(r, 300));
        return null;
      }
      const { data } = await plansApi.update(id, payload);
      return normalizePlan(unwrapApiData(data));
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.plans.detail(id) });
      const previousDetail = queryClient.getQueryData<Plan>(queryKeys.plans.detail(id));

      updatePlanEverywhere(queryClient, id, (p) => ({
        ...p,
        ...(payload.titre !== undefined ? { titre: payload.titre } : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        ...(payload.ville !== undefined ? { ville: payload.ville } : {}),
        ...(payload.categoryIds?.[0] ? { categorie_id: payload.categoryIds[0] } : {}),
        ...(payload.showInReels !== undefined ? { show_in_reels: payload.showInReels } : {}),
        ...(payload.media !== undefined ? { media: payload.media } : {}),
      }));

      return { previousDetail };
    },
    onSuccess: (updatedPlan) => {
      if (updatedPlan && updatedPlan.id) {
        updatePlanEverywhere(queryClient, id, (p) => ({ ...p, ...updatedPlan }));
      }
      notify.success("planUpdated");
      invalidateActivePlanCaches(queryClient, id);
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previousDetail) {
        queryClient.setQueryData(queryKeys.plans.detail(id), ctx.previousDetail);
      }
      notify.error("planUpdateFailed");
    },
  });
}

export function useDeletePlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        await new Promise((r) => setTimeout(r, 300));
        return { success: true };
      }
      const { data } = await plansApi.delete(id);
      return unwrapApiData(data);
    },
    onMutate: async (id: string) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.plans.lists }),
        queryClient.cancelQueries({ queryKey: queryKeys.feed.top }),
        queryClient.cancelQueries({ queryKey: queryKeys.feed.topInfinite }),
        queryClient.cancelQueries({ queryKey: queryKeys.feed.recommended }),
        queryClient.cancelQueries({ queryKey: queryKeys.feed.recommendedInfinite }),
        queryClient.cancelQueries({ queryKey: queryKeys.feed.reels }),
        queryClient.cancelQueries({ queryKey: queryKeys.auth.favorites }),
      ]);

      const previousLists = queryClient.getQueriesData<Plan[]>({ queryKey: queryKeys.plans.lists });
      const previousFeedTop = queryClient.getQueryData<Plan[]>(queryKeys.feed.top);
      const previousFeedTopInfinite = queryClient.getQueryData<
        InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }>
      >(queryKeys.feed.topInfinite);
      const previousFeedRec = queryClient.getQueryData<Plan[]>(queryKeys.feed.recommended);
      const previousFeedRecInfinite = queryClient.getQueryData<
        InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }>
      >(queryKeys.feed.recommendedInfinite);
      const previousFavorites = queryClient.getQueryData<Plan[]>(queryKeys.auth.favorites);
      const previousUsers = queryClient.getQueriesData<PublicUserProfile>({
        queryKey: queryKeys.users.all,
      });

      const removePlan = (list: Plan[] | undefined) =>
        Array.isArray(list) ? list.filter((p) => p.id !== id) : list;

      queryClient.setQueriesData<Plan[]>({ queryKey: queryKeys.plans.lists }, removePlan);
      queryClient.setQueriesData<Plan[]>({ queryKey: queryKeys.plans.mapSearches }, removePlan);
      if (previousFeedTop) queryClient.setQueryData<Plan[]>(queryKeys.feed.top, removePlan);
      if (previousFeedTopInfinite) {
        queryClient.setQueryData<
          InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }>
        >(queryKeys.feed.topInfinite, (old) => removePlanFromInfinitePages(old, id));
      }
      if (previousFeedRec) queryClient.setQueryData<Plan[]>(queryKeys.feed.recommended, removePlan);
      if (previousFeedRecInfinite) {
        queryClient.setQueryData<
          InfiniteData<Plan[] | { items: Plan[]; nextCursor: string | null; hasMore: boolean }>
        >(queryKeys.feed.recommendedInfinite, (old) => removePlanFromInfinitePages(old, id));
      }
      queryClient.setQueriesData<
        InfiniteData<{ items: Array<{ planId: string }> }>
      >({ queryKey: queryKeys.feed.reels }, (old) => {
        if (!old || !Array.isArray(old.pages)) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            items: Array.isArray(page.items)
              ? page.items.filter((item) => item.planId !== id)
              : page.items,
          })),
        };
      });
      if (previousFavorites) queryClient.setQueryData<Plan[]>(queryKeys.auth.favorites, removePlan);
      queryClient.setQueriesData<PublicUserProfile>({ queryKey: queryKeys.users.all }, (old) => {
        if (!old || !Array.isArray(old.plans)) return old;
        const filtered = old.plans.filter((p) => p.id !== id);
        return {
          ...old,
          plans: filtered,
          plans_count:
            typeof old.plans_count === "number"
              ? Math.max(0, old.plans_count - (old.plans.length - filtered.length))
              : filtered.length,
        };
      });

      return {
        previousLists,
        previousFeedTop,
        previousFeedTopInfinite,
        previousFeedRec,
        previousFeedRecInfinite,
        previousFavorites,
        previousUsers,
      };
    },
    onError: (_err, _id, ctx) => {
      ctx?.previousLists?.forEach(([key, data]) => queryClient.setQueryData(key, data));
      if (ctx?.previousFeedTop) queryClient.setQueryData(queryKeys.feed.top, ctx.previousFeedTop);
      if (ctx?.previousFeedTopInfinite) {
        queryClient.setQueryData(queryKeys.feed.topInfinite, ctx.previousFeedTopInfinite);
      }
      if (ctx?.previousFeedRec) {
        queryClient.setQueryData(queryKeys.feed.recommended, ctx.previousFeedRec);
      }
      if (ctx?.previousFeedRecInfinite) {
        queryClient.setQueryData(queryKeys.feed.recommendedInfinite, ctx.previousFeedRecInfinite);
      }
      if (ctx?.previousFavorites) {
        queryClient.setQueryData(queryKeys.auth.favorites, ctx.previousFavorites);
      }
      ctx?.previousUsers?.forEach(([key, data]) => queryClient.setQueryData(key, data));
      notify.error("planDeleteFailed");
    },
    onSuccess: (_data, id) => {
      notify.success("planDeleted");
      useStore.getState().removeFavorite(id);
      queryClient.removeQueries({ queryKey: queryKeys.plans.detail(id) });
      if (process.env.NEXT_PUBLIC_USE_MOCK !== "true") {
        invalidateActivePlanCaches(queryClient);
      }
    },
  });
}
