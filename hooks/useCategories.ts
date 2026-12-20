"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notify, resolveToastMessage } from "@/lib/notify";
import { categoriesApi, getApiErrorMessage, IS_MOCK_MODE, unwrapApiData, usersApi } from "@/lib/api";
import { normalizeCategory } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import type { Category } from "@/types";

export function useCategories() {
  return useQuery<Category[]>({
    queryKey: queryKeys.categories.all,
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        const { mockCategories } = await import("@/lib/mock-data/categories");
        return mockCategories;
      }
      const { data } = await categoriesApi.getAll();
      const rawList = unwrapApiData<unknown[]>(data);
      return Array.isArray(rawList) ? rawList.map(normalizeCategory) : [];
    },
    staleTime: 1000 * 60 * 60 * 24, // 24h : taxonomie stable
  });
}

export function useToggleHiddenCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ categoryId, hidden }: { categoryId: string; hidden: boolean }) => {
      if (IS_MOCK_MODE) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return { categoryId, hidden };
      }
      const { data } = await usersApi.setCategoryHidden(categoryId, hidden);
      return unwrapApiData(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommendedInfinite });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.reels });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists });
    },
    onError: (err) => {
      notify.errorMessage(getApiErrorMessage(err, resolveToastMessage("categoryPrefFailed")));
    },
  });
}
