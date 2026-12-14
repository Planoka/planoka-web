"use client";

import { useAuth } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { feedApi } from "@/lib/api";
import { extractPlansArray } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import type { Plan } from "@/types";

export function useFeed() {
  const { isLoaded, isSignedIn } = useAuth();

  return useQuery<Plan[]>({
    queryKey: isSignedIn ? queryKeys.feed.recommended : queryKeys.feed.top,
    queryFn: async () => {
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        const { getPlansWithDetails } = await import("@/lib/mock-data");
        return getPlansWithDetails().filter((p) => p.is_featured);
      }
      const { data } = isSignedIn
        ? await feedApi.getRecommended()
        : await feedApi.getTop();
      return extractPlansArray(data);
    },
    enabled: process.env.NEXT_PUBLIC_USE_MOCK === "true" || isLoaded,
    staleTime: 1000 * 60 * 2,
    refetchInterval: false,
  });
}
