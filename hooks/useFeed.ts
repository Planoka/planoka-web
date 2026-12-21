"use client";

import { useCallback, useMemo, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { feedApi, IS_MOCK_MODE, isInvalidCursorError } from "@/lib/api";
import {
  extractPaginatedPlans,
  extractPlansArray,
  type PaginatedPlansPage,
} from "@/lib/api-adapters";
import { FEED_FIRST_PAGE_SIZE, FEED_PAGE_SIZE } from "@/lib/constants";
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
        const res = await feedApi.getRecommended({ limit: FEED_FIRST_PAGE_SIZE, sessionId });
        const headerSession = extractFeedSessionHeader(res.headers);
        if (headerSession) setFeedSessionId(headerSession);
        return extractPlansArray(res.data);
      }
      const { data } = await feedApi.getTop({ limit: FEED_FIRST_PAGE_SIZE });
      return extractPlansArray(data);
    },
    enabled: IS_MOCK_MODE || isLoaded,
    staleTime: 1000 * 60 * 2,
    refetchInterval: false,
  });
}

export function deduplicatePlansById(pages: Array<Plan[] | PaginatedPlansPage>): Plan[] {
  const seen = new Set<string>();
  const merged: Plan[] = [];
  for (const page of pages) {
    const items = Array.isArray(page) ? page : (page?.items ?? []);
    for (const plan of items) {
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

  const query = useInfiniteQuery<
    PaginatedPlansPage,
    Error,
    { pages: PaginatedPlansPage[]; pageParams: Array<string | undefined> },
    readonly unknown[],
    string | undefined
  >({
    queryKey: isSignedIn ? queryKeys.feed.recommendedInfinite : queryKeys.feed.topInfinite,
    initialPageParam: undefined,
    maxPages: 6,
    queryFn: async ({ pageParam }) => {
      const pageLimit = pageParam ? limit : FEED_FIRST_PAGE_SIZE;

      if (IS_MOCK_MODE) {
        const { getPlansWithDetails } = await import("@/lib/mock-data");
        const all = getPlansWithDetails();
        const offset = pageParam ? Number(pageParam) || 0 : 0;
        const items = all.slice(offset, offset + pageLimit);
        const hasMore = offset + items.length < all.length;
        return {
          items,
          nextCursor: hasMore ? String(offset + items.length) : null,
          hasMore,
        };
      }

      if (!isSignedIn) {
        try {
          const res = await feedApi.getTop({ cursor: pageParam, limit: pageLimit });
          return extractPaginatedPlans(res.data);
        } catch (err) {
          if (pageParam && isInvalidCursorError(err)) {
            const res = await feedApi.getTop({ limit: FEED_FIRST_PAGE_SIZE });
            return extractPaginatedPlans(res.data);
          }
          throw err;
        }
      }

      const isRefresh = !pageParam && refreshNextRef.current;
      if (isRefresh) refreshNextRef.current = false;

      const sessionId = getOrCreateFeedSessionId();
      try {
        const res = await feedApi.getRecommended({
          cursor: pageParam,
          limit: pageLimit,
          sessionId,
          ...(isRefresh ? { refresh: true } : {}),
        });
        const headerSession = extractFeedSessionHeader(res.headers);
        if (headerSession) setFeedSessionId(headerSession);
        return extractPaginatedPlans(res.data);
      } catch (err) {
        if (pageParam && isInvalidCursorError(err)) {
          resetFeedSessionId();
          const freshSession = getOrCreateFeedSessionId();
          const res = await feedApi.getRecommended({
            limit: FEED_FIRST_PAGE_SIZE,
            sessionId: freshSession,
            refresh: true,
          });
          const headerSession = extractFeedSessionHeader(res.headers);
          if (headerSession) setFeedSessionId(headerSession);
          return extractPaginatedPlans(res.data);
        }
        throw err;
      }
    },
    getNextPageParam: (lastPage) =>
      lastPage?.hasMore && lastPage.nextCursor ? lastPage.nextCursor : undefined,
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
