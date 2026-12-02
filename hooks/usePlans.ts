"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IS_MOCK_MODE, plansApi, unwrapApiData } from "@/lib/api";
import { extractPlansArray, normalizePlan } from "@/lib/api-adapters";
import { getPlansWithDetails } from "@/lib/mock-data";
import { queryKeys } from "@/lib/queryKeys";
import type { Plan, ReportReason, UpdatePlanPayload } from "@/types";

export function usePlans(categoryId?: string | null) {
  return useQuery<Plan[]>({
    queryKey: queryKeys.plans.all({ categoryId: categoryId ?? null }),
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        if (categoryId) {
          return getPlansWithDetails().filter((p) => p.categorie_id === categoryId);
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
      await queryClient.cancelQueries({ queryKey: queryKeys.plans.detail(id) });
      const previousPlan = queryClient.getQueryData<Plan>(queryKeys.plans.detail(id));

      if (previousPlan) {
        const nextBoosted = !previousPlan.is_boosted;
        queryClient.setQueryData<Plan>(queryKeys.plans.detail(id), {
          ...previousPlan,
          is_boosted: nextBoosted,
          boosts_count: Math.max(0, previousPlan.boosts_count + (nextBoosted ? 1 : -1)),
        });
      }

      return { previousPlan };
    },
    onError: (_err, id, context) => {
      if (context?.previousPlan) {
        queryClient.setQueryData(queryKeys.plans.detail(id), context.previousPlan);
      }
      toast.error("Impossible de booster ce plan.");
    },
    onSettled: (_data, _err, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.detail(id) });
      queryClient.invalidateQueries({ queryKey: ["plans", "list"] });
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
      await queryClient.cancelQueries({ queryKey: queryKeys.plans.detail(id) });
      const previousPlan = queryClient.getQueryData<Plan>(queryKeys.plans.detail(id));

      if (previousPlan) {
        queryClient.setQueryData<Plan>(queryKeys.plans.detail(id), {
          ...previousPlan,
          is_favorited: !previousPlan.is_favorited,
        });
      }

      return { previousPlan };
    },
    onError: (_err, id, context) => {
      if (context?.previousPlan) {
        queryClient.setQueryData(queryKeys.plans.detail(id), context.previousPlan);
      }
      toast.error("Impossible de modifier les favoris.");
    },
    onSettled: (_data, _err, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.favorites });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.detail(id) });
      queryClient.invalidateQueries({ queryKey: ["plans", "list"] });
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
      queryClient.invalidateQueries({ queryKey: ["plans", "list"] });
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
      queryClient.invalidateQueries({ queryKey: ["plans", "list"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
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
      queryClient.removeQueries({ queryKey: queryKeys.plans.detail(id) });
      queryClient.invalidateQueries({ queryKey: ["plans", "list"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
    },
    onError: () => {
      toast.error("Impossible de supprimer ce plan.");
    },
  });
}
