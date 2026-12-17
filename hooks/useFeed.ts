"use client";

import { useCallback, useMemo, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { feedApi, IS_MOCK_MODE } from "@/lib/api";
import { extractPlansArray } from "@/lib/api-adapters";
import { FEED_PAGE_SIZE } from "@/lib/constants";
import {
  extractFeedSessionHeader,
  getOrCreateFeedSessionId,
  resetFeedSessionId,
  setFeedSessionId,
} from "@/lib/feed-session";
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
      if (isSignedIn) {
        const sessionId = getOrCreateFeedSessionId();
        const res = await feedApi.getRecommended({ page: 1, limit: FEED_PAGE_SIZE, sessionId });
        const headerSession = extractFeedSessionHeader(res.headers);
        if (headerSession) setFeedSessionId(headerSession);
        return extractPlansArray(res.data);
      }
      const { data } = await feedApi.getTop();
      return extractPlansArray(data);
    },
    enabled: IS_MOCK_MODE || isLoaded,
    staleTime: 1000 * 60 * 2,
    refetchInterval: false,
  });
}

export function deduplicatePlansById(pages: Plan[][]): Plan[] {
  const seen = new Set<string>();
  const merged: Plan[] = [];
  for (const page of pages) {
    for (const plan of page) {
      if (!plan.id || seen.has(plan.id)) continue;
      seen.add(plan.id);
      merged.push(plan);
    }
  }
  return merged;
}

export function useRecommendedFeed(limit = FEED_PAGE_SIZE) {
  const { isLoaded, isSignedIn } = useAuth();
  const queryClient = useQueryClient();
  const refreshNextRef = useRef(false);

  const query = useInfiniteQuery<Plan[]>({
    queryKey: isSignedIn ? queryKeys.feed.recommendedInfinite : queryKeys.feed.topInfinite,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const page = typeof pageParam === "number" ? pageParam : 1;

      if (IS_MOCK_MODE) {
        const { getPlansWithDetails } = await import("@/lib/mock-data");
        const all = getPlansWithDetails();
        const start = (page - 1) * limit;
        return all.slice(start, start + limit);
      }

      if (!isSignedIn) {
        if (page > 1) return [];
        const res = await feedApi.getTop();
        return extractPlansArray(res.data);
      }

      const isRefresh = page === 1 && refreshNextRef.current;
      if (isRefresh) refreshNextRef.current = false;

      const sessionId = getOrCreateFeedSessionId();
      const res = await feedApi.getRecommended({
        page,
        limit,
        sessionId,
        ...(isRefresh ? { refresh: true } : {}),
      });
      const headerSession = extractFeedSessionHeader(res.headers);
      if (headerSession) setFeedSessionId(headerSession);
      return extractPlansArray(res.data);
    },
    getNextPageParam: (lastPage, allPages) => {
      if (!isSignedIn && !IS_MOCK_MODE) return undefined;
      if (!Array.isArray(lastPage) || lastPage.length < limit) return undefined;

      if (allPages.length > 1) {
        const prevIds = new Set(allPages.slice(0, -1).flat().map((p) => p.id));
        const hasNewPlan = lastPage.some((p) => p.id && !prevIds.has(p.id));
        if (!hasNewPlan) return undefined;
      }

      return allPages.length + 1;
    },
    enabled: IS_MOCK_MODE || isLoaded,
    staleTime: 1000 * 60 * 2,
    refetchInterval: false,
  });

  const plans = useMemo(
    () => deduplicatePlansById(query.data?.pages ?? []),
    [query.data?.pages]
  );

  const refreshFeed = useCallback(async () => {
    resetFeedSessionId();
    refreshNextRef.current = true;
    const queryKey = isSignedIn
      ? queryKeys.feed.recommendedInfinite
      : queryKeys.feed.topInfinite;
    await queryClient.resetQueries({ queryKey });
    return queryClient.getQueryState(queryKey)?.status !== "error";
  }, [isSignedIn, queryClient]);

  return {
    plans,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isFetchingNextPage: query.isFetchingNextPage,
    isError: query.isError,
    error: query.error,
    hasNextPage: Boolean(query.hasNextPage),
    fetchNextPage: query.fetchNextPage,
    refetch: query.refetch,
    refreshFeed,
  };
}
