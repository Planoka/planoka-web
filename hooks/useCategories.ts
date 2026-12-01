"use client";

import { useQuery } from "@tanstack/react-query";
import { categoriesApi, IS_MOCK_MODE, unwrapApiData } from "@/lib/api";
import { normalizeCategory } from "@/lib/api-adapters";
import { mockCategories } from "@/lib/mock-data/categories";
import { queryKeys } from "@/lib/queryKeys";
import type { Category } from "@/types";

export function useCategories() {
  return useQuery<Category[]>({
    queryKey: queryKeys.categories.all,
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        return mockCategories;
      }
      const { data } = await categoriesApi.getAll();
      const rawList = unwrapApiData<unknown[]>(data);
      return Array.isArray(rawList) ? rawList.map(normalizeCategory) : [];
    },
    staleTime: 1000 * 60 * 60 * 24, // 24h : taxonomie stable
  });
}

