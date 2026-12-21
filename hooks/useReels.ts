"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { feedApi, IS_MOCK_MODE, isInvalidCursorError, plansApi } from "@/lib/api";
import { extractPaginatedPlans, normalizeReelsFeedResponse } from "@/lib/api-adapters";
import { REELS_PAGE_SIZE } from "@/lib/constants";
import {
  extractFeedSessionHeader,
  generateUuid,
  resetReelsSessionId,
  setReelsSessionId,
} from "@/lib/feed-session";
import {
  clearReelsWindowCache,
  readReelsWindowCache,
  writeReelsWindowCache,
} from "@/lib/reels-window-cache";
import { queryKeys } from "@/lib/queryKeys";
import type { Plan, ReelItem, ReelsFeedResponse } from "@/types";

function plansToReelItems(plans: Plan[], minPhotos = 2): ReelItem[] {
  return plans
    .filter((p) => {
      if (p.show_in_reels === false) return false;
      const hasVideo = Boolean(p.video_url || p.media?.some((m) => m.type === "VIDEO"));
      if (hasVideo) return true;
      const photoCount =
        p.media?.filter((m) => m.type === "PHOTO").length ??
        (p.images && p.images.length > 0 ? p.images.length : p.image_url ? 1 : 0);
      return photoCount >= minPhotos;
    })
    .map((p) => {
      const videoMedia = p.media?.find((m) => m.type === "VIDEO");
      const photoUrls = p.media?.filter((m) => m.type === "PHOTO").map((m) => m.url)
        ?? (p.images && p.images.length > 0 ? p.images : p.image_url ? [p.image_url] : []);

      const media: ReelItem["media"] = videoMedia || p.video_url
        ? [
            {
              url: videoMedia?.url ?? p.video_url!,
              type: "VIDEO" as const,
              posterUrl: videoMedia?.posterUrl ?? p.image_url ?? undefined,
              streamUrl: videoMedia?.streamUrl,
              durationMs: videoMedia?.durationMs,
            },
          ]
        : photoUrls.map((url) => ({
            url,
            type: "PHOTO" as const,
          }));

      return {
        planId: p.id,
        reelFormat: videoMedia || p.video_url ? "VIDEO" : "PHOTOS",
        media,
        title: p.titre,
        description: p.description || undefined,
        ville: p.ville,
        categories: p.categories ?? (p.category ? [p.category] : []),
        author: p.author,
        counters: {
          boosts: p.boosts_count,
          favorites: p.favorites_count ?? 0,
          comments: p.comments_count,
          shares: p.shares_count,
        },
        viewerState: {
          boosted: Boolean(p.is_boosted),
          favorited: Boolean(p.is_favorited),
        },
      };
    });
}

export function deduplicateReelsByPlanId(pages: ReelItem[][]): ReelItem[] {
  const seen = new Set<string>();
  const merged: ReelItem[] = [];
  for (const page of pages) {
    for (const item of page) {
      if (!item.planId || seen.has(item.planId)) continue;
      if (item.reelFormat === "NONE" || item.media.length === 0) continue;
      seen.add(item.planId);
      merged.push(item);
    }
  }
  return merged;
}

export function useReelsFeed(limit = REELS_PAGE_SIZE) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const queryClient = useQueryClient();
  const initialCacheRef = useRef(readReelsWindowCache(userId));
  const [sessionId, setSessionId] = useState(
    () => initialCacheRef.current?.sessionId ?? generateUuid()
  );
  const [resumeIndex, setResumeIndex] = useState(
    () => initialCacheRef.current?.resumeIndex ?? 0
  );

  // If Clerk finishes loading and userId resolves after mount, check cache for that userId
  useEffect(() => {
    if (!isLoaded) return;
    const cached = readReelsWindowCache(userId);
    if (cached && cached.sessionId !== sessionId) {
      initialCacheRef.current = cached;
      setSessionId(cached.sessionId);
      setResumeIndex(cached.resumeIndex);
    }
  }, [isLoaded, userId, sessionId]);

  const startNewSession = useCallback(() => {
    clearReelsWindowCache();
    initialCacheRef.current = null;
    setResumeIndex(0);
    const nextId = resetReelsSessionId();
    setSessionId(nextId);
    void queryClient.invalidateQueries({ queryKey: queryKeys.feed.reels });
  }, [queryClient]);

  useEffect(() => {
    setReelsSessionId(sessionId);
  }, [sessionId]);

  const cachedInitialData = useMemo(() => {
    const cached = readReelsWindowCache(userId);
    if (!cached || cached.sessionId !== sessionId) return undefined;
    return {
      pages: [
        {
          page: 1,
          sessionId: cached.sessionId,
          nextCursor: cached.nextCursor,
          hasMore: cached.hasMore,
          items: cached.items,
        },
      ],
      pageParams: [undefined] as Array<string | undefined>,
    };
  }, [userId, sessionId]);

  const query = useInfiniteQuery<
    ReelsFeedResponse,
    Error,
    { pages: ReelsFeedResponse[]; pageParams: Array<string | undefined> },
    readonly unknown[],
    string | undefined
  >({
    queryKey: [...queryKeys.feed.reels, userId ?? "signed-out", sessionId],
    initialPageParam: undefined,
    maxPages: 6,
    initialData: cachedInitialData,
    initialDataUpdatedAt: cachedInitialData ? initialCacheRef.current?.savedAt : undefined,
    queryFn: async ({ pageParam }) => {
      if (IS_MOCK_MODE) {
        const { getPlansWithDetails } = await import("@/lib/mock-data");
        const all = getPlansWithDetails().filter((p) => p.video_url || p.image_url);
        const start = pageParam ? Number(pageParam) || 0 : 0;
        const slice = all.slice(start, start + limit);
        const hasMore = start + slice.length < all.length;
        return {
          page: 1,
          sessionId,
          nextCursor: hasMore ? String(start + slice.length) : null,
          hasMore,
          items: slice.map((p) => ({
            planId: p.id,
            reelFormat: p.video_url ? "VIDEO" : "PHOTOS",
            media: p.video_url
              ? [
                  {
                    url: p.video_url,
                    type: "VIDEO" as const,
                    posterUrl: p.image_url ?? undefined,
                  },
                ]
              : (p.images ?? (p.image_url ? [p.image_url] : [])).map((url) => ({
                  url,
                  type: "PHOTO" as const,
                })),
            title: p.titre,
            ville: p.ville,
            categories: p.categories ?? (p.category ? [p.category] : []),
            author: p.author,
            counters: {
              boosts: p.boosts_count,
              favorites: p.favorites_count ?? 0,
              comments: p.comments_count,
              shares: p.shares_count,
            },
            viewerState: {
              boosted: Boolean(p.is_boosted),
              favorited: Boolean(p.is_favorited),
            },
          })),
        };
      }

      let parsed: ReelsFeedResponse;
      try {
        const res = await feedApi.getReels({ cursor: pageParam, limit, sessionId });
        const headerSession = extractFeedSessionHeader(res.headers);
        parsed = normalizeReelsFeedResponse(res.data, headerSession);
      } catch (err) {
        if (pageParam && isInvalidCursorError(err)) {
          const fresh = resetReelsSessionId();
          const res = await feedApi.getReels({ limit, sessionId: fresh });
          const headerSession = extractFeedSessionHeader(res.headers);
          parsed = normalizeReelsFeedResponse(res.data, headerSession);
        } else {
          throw err;
        }
      }
      if (parsed.sessionId) {
        setReelsSessionId(parsed.sessionId);
      }

      if (parsed.items.length === 0 && !pageParam) {
        const fallbackRes = await plansApi.getAll({ limit: 24 });
        const fallbackPlans = extractPaginatedPlans(fallbackRes.data).items;
        let fallbackItems = plansToReelItems(fallbackPlans, 2);
        if (fallbackItems.length === 0) {
          fallbackItems = plansToReelItems(fallbackPlans, 1);
        }
        if (fallbackItems.length > 0) {
          return {
            page: 1,
            sessionId: parsed.sessionId ?? sessionId,
            nextCursor: null,
            hasMore: false,
            items: fallbackItems,
          };
        }
      }
      return parsed;
    },
    getNextPageParam: (lastPage) =>
      lastPage?.hasMore && lastPage.nextCursor ? lastPage.nextCursor : undefined,
    enabled: Boolean(sessionId) && (IS_MOCK_MODE || (isLoaded && Boolean(isSignedIn))),
    staleTime: 1000 * 60 * 5,
    refetchOnMount: false,
    refetchInterval: false,
  });

  const items = useMemo(
    () => deduplicateReelsByPlanId((query.data?.pages ?? []).map((p) => p.items)),
    [query.data?.pages]
  );
  const authRequired = !IS_MOCK_MODE && isLoaded && !isSignedIn;

  const saveWindowAt = useCallback(
    (activeIndex: number) => {
      if (items.length === 0) return;
      const pages = query.data?.pages ?? [];
      const lastPage = pages[pages.length - 1];
      writeReelsWindowCache({
        userId,
        sessionId,
        allItems: items,
        currentIndex: activeIndex,
        nextCursor: lastPage?.nextCursor ?? null,
        hasMore: Boolean(lastPage?.hasMore),
      });
    },
    [items, query.data?.pages, sessionId, userId]
  );

  return {
    items,
    resumeIndex,
    saveWindowAt,
    isLoading: (!IS_MOCK_MODE && !isLoaded) || (!authRequired && query.isLoading),
    authRequired,
    isError: query.isError,
    error: query.error,
    hasNextPage: Boolean(query.hasNextPage),
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: query.fetchNextPage,
    refetch: query.refetch,
    startNewSession,
  };
}

