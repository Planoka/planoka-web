"use client";

import { useQuery } from "@tanstack/react-query";
import { searchApi } from "@/lib/api";
import {
  normalizeSearchResults,
  type GlobalSearchResults,
} from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import { useDebounce } from "@/hooks/useDebounce";

const EMPTY_RESULTS: GlobalSearchResults = {
  users: [],
  plans: [],
  categories: [],
  cities: [],
};

export function useGlobalSearch(query: string, debounceMs = 350) {
  const debounced = useDebounce(query.trim(), debounceMs);

  return useQuery<GlobalSearchResults>({
    queryKey: queryKeys.search(debounced),
    queryFn: async () => {
      if (debounced.length < 2) return EMPTY_RESULTS;

      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        const { getPlansWithDetails, mockCategories, mockUsers } = await import(
          "@/lib/mock-data"
        );
        const q = debounced.toLowerCase();
        return {
          users: mockUsers.filter((u) => u.nom.toLowerCase().includes(q)),
          plans: getPlansWithDetails().filter(
            (p) =>
              p.titre.toLowerCase().includes(q) ||
              p.ville.toLowerCase().includes(q) ||
              p.description.toLowerCase().includes(q)
          ),
          categories: mockCategories.filter(
            (c) =>
              c.nom_fr.toLowerCase().includes(q) ||
              c.nom_en.toLowerCase().includes(q)
          ),
          cities: [],
        };
      }

      const { data } = await searchApi.search(debounced);
      return normalizeSearchResults(data);
    },
    enabled: debounced.length >= 2,
    staleTime: 1000 * 60,
  });
}

