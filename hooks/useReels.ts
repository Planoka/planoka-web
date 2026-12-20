"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useInfiniteQuery } from "@tanstack/react-query";
import { feedApi, IS_MOCK_MODE, plansApi, unwrapApiData } from "@/lib/api";
import { normalizePlan, normalizeReelsFeedResponse } from "@/lib/api-adapters";
import { REELS_PAGE_SIZE } from "@/lib/constants";
import {
  extractFeedSessionHeader,
  generateUuid,
  resetReelsSessionId,
  setReelsSessionId,
} from "@/lib/feed-session";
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
  const [sessionId, setSessionId] = useState(() => generateUuid());

  const startNewSession = useCallback(() => {
    setSessionId(resetReelsSessionId());
  }, []);

  useEffect(() => {
    setReelsSessionId(sessionId);
  }, [sessionId]);

  const query = useInfiniteQuery<ReelsFeedResponse>({
    queryKey: [...queryKeys.feed.reels, userId ?? "signed-out", sessionId],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const page = typeof pageParam === "number" ? pageParam : 1;
      if (IS_MOCK_MODE) {
        const { getPlansWithDetails } = await import("@/lib/mock-data");
        const all = getPlansWithDetails().filter((p) => p.video_url || p.image_url);
        const start = (page - 1) * limit;
        const slice = all.slice(start, start + limit);
        return {
          page,
          sessionId,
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

      const res = await feedApi.getReels({ page, limit, sessionId });
      const headerSession = extractFeedSessionHeader(res.headers);
      const parsed = normalizeReelsFeedResponse(res.data, headerSession);
      if (parsed.sessionId) {
        setReelsSessionId(parsed.sessionId);
      }

      if (parsed.items.length === 0 && page === 1) {
        const fallbackRes = await plansApi.getAll({ page: 1, limit: 30 });
        const unwrapped = unwrapApiData<{ data?: unknown[] } | unknown[]>(fallbackRes.data);
        const rawList = Array.isArray(unwrapped)
          ? unwrapped
          : Array.isArray(unwrapped?.data)
            ? unwrapped.data
            : [];
        const fallbackPlans = rawList.map(normalizePlan);
        let fallbackItems = plansToReelItems(fallbackPlans, 2);
        if (fallbackItems.length === 0) {
          fallbackItems = plansToReelItems(fallbackPlans, 1);
        }
        if (fallbackItems.length > 0) {
          return {
            page,
            sessionId: parsed.sessionId ?? sessionId,
            items: fallbackItems,
          };
        }
      }
      return parsed;
    },
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || !Array.isArray(lastPage.items) || lastPage.items.length === 0) {
        return undefined;
      }
      if (allPages.length > 1) {
        const prevIds = new Set(allPages.slice(0, -1).flatMap((p) => p.items.map((i) => i.planId)));
        const hasNew = lastPage.items.some((i) => i.planId && !prevIds.has(i.planId));
        if (!hasNew) return undefined;
      }
      return allPages.length + 1;
    },
    enabled: Boolean(sessionId) && (IS_MOCK_MODE || (isLoaded && Boolean(isSignedIn))),
    staleTime: 1000 * 60,
    refetchInterval: false,
  });

  const items = useMemo(
    () => deduplicateReelsByPlanId((query.data?.pages ?? []).map((p) => p.items)),
    [query.data?.pages]
  );
  const authRequired = !IS_MOCK_MODE && isLoaded && !isSignedIn;

  return {
    items,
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

