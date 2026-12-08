"use client";

import { useQuery } from "@tanstack/react-query";
import { categoriesApi, unwrapApiData } from "@/lib/api";
import { normalizeCategory } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import type { Category } from "@/types";

export function useCategories() {
  return useQuery<Category[]>({
    queryKey: queryKeys.categories.all,
    queryFn: async () => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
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

