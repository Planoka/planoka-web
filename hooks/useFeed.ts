"use client";

import { useAuth } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { feedApi, IS_MOCK_MODE } from "@/lib/api";
import { extractPlansArray } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import type { Plan } from "@/types";

export function useFeed() {
  const { isLoaded, isSignedIn } = useAuth();

  return useQuery<Plan[]>({
    queryKey: isSignedIn ? queryKeys.feed.recommended : queryKeys.feed.top,
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        const { getPlansWithDetails } = await import("@/lib/mock-data");
        return getPlansWithDetails().filter((p) => p.is_featured);
      }
      const { data } = isSignedIn
        ? await feedApi.getRecommended()
        : await feedApi.getTop();
      return extractPlansArray(data);
    },
    enabled: IS_MOCK_MODE || isLoaded,
    staleTime: 1000 * 15,
    refetchInterval: IS_MOCK_MODE ? false : 1000 * 30,
    refetchIntervalInBackground: false,
  });
}
