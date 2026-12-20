import { QueryClient } from "@tanstack/react-query";
import { normalizeCategory, normalizePlan } from "@/lib/api-adapters";
import { FEED_PAGE_SIZE, SEARCH_FEED_PAGE_SIZE } from "@/lib/constants";
import { queryKeys } from "@/lib/queryKeys";

const API_BASE = (
  process.env.PLANOKA_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://planoka-api.vercel.app"
).replace(/\/+$/, "");

async function fetchPublicJson(path: string, revalidateSeconds: number, tags: string[]) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      next: { revalidate: revalidateSeconds, tags },
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: unknown } | unknown;
    return json && typeof json === "object" && "data" in json ? json.data : json;
  } catch {
    return null;
  }
}

export async function prefetchPublicHomeData() {
  const queryClient = new QueryClient();

  await Promise.allSettled([
    queryClient.prefetchQuery({
      queryKey: queryKeys.categories.all,
      queryFn: async () => {
        const raw = await fetchPublicJson("/api/categories", 3600, ["categories"]);
        return Array.isArray(raw) ? raw.map(normalizeCategory) : [];
      },
      staleTime: 1000 * 60 * 60 * 24,
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.feed.top,
      queryFn: async () => {
        const raw = await fetchPublicJson("/api/feed/top?page=1&limit=12", 60, ["feed-top"]);
        return Array.isArray(raw) ? raw.map(normalizePlan) : [];
      },
      staleTime: 1000 * 60,
    }),
  ]);

  return queryClient;
}

export async function prefetchPublicPlansData() {
  const queryClient = new QueryClient();

  await Promise.allSettled([
    queryClient.prefetchQuery({
      queryKey: queryKeys.categories.all,
      queryFn: async () => {
        const raw = await fetchPublicJson("/api/categories", 3600, ["categories"]);
        return Array.isArray(raw) ? raw.map(normalizeCategory) : [];
      },
      staleTime: 1000 * 60 * 60 * 24,
    }),
    queryClient.prefetchInfiniteQuery({
      queryKey: queryKeys.feed.topInfinite,
      initialPageParam: 1,
      getNextPageParam: (lastPage, allPages) =>
        Array.isArray(lastPage) && lastPage.length > 0 ? allPages.length + 1 : undefined,
      queryFn: async () => {
        const raw = await fetchPublicJson(
          `/api/feed/top?page=1&limit=${FEED_PAGE_SIZE}`,
          60,
          ["feed-top"]
        );
        return Array.isArray(raw) ? raw.map(normalizePlan) : [];
      },
      staleTime: 1000 * 60 * 2,
    }),
  ]);

  return queryClient;
}

export async function prefetchExploreData() {
  const queryClient = new QueryClient();

  await Promise.allSettled([
    queryClient.prefetchQuery({
      queryKey: queryKeys.categories.all,
      queryFn: async () => {
        const raw = await fetchPublicJson("/api/categories", 3600, ["categories"]);
        return Array.isArray(raw) ? raw.map(normalizeCategory) : [];
      },
      staleTime: 1000 * 60 * 60 * 24,
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.plans.mapSearch({ categoryId: undefined }),
      queryFn: async () => {
        const raw = await fetchPublicJson("/api/plans/map-search", 60, ["map-search"]);
        return Array.isArray(raw) ? raw.map(normalizePlan) : [];
      },
      staleTime: 1000 * 60 * 2,
    }),
  ]);

  return queryClient;
}

export async function prefetchSearchData() {
  const queryClient = new QueryClient();

  await Promise.allSettled([
    queryClient.prefetchQuery({
      queryKey: queryKeys.categories.all,
      queryFn: async () => {
        const raw = await fetchPublicJson("/api/categories", 3600, ["categories"]);
        return Array.isArray(raw) ? raw.map(normalizeCategory) : [];
      },
      staleTime: 1000 * 60 * 60 * 24,
    }),
    queryClient.prefetchInfiniteQuery({
      queryKey: queryKeys.feed.topInfinite,
      initialPageParam: 1,
      getNextPageParam: (lastPage, allPages) =>
        Array.isArray(lastPage) && lastPage.length > 0 ? allPages.length + 1 : undefined,
      queryFn: async () => {
        const raw = await fetchPublicJson(
          `/api/feed/top?page=1&limit=${SEARCH_FEED_PAGE_SIZE}`,
          60,
          ["feed-top"]
        );
        return Array.isArray(raw) ? raw.map(normalizePlan) : [];
      },
      staleTime: 1000 * 60,
    }),
  ]);

  return queryClient;
}

export async function prefetchReelsData() {
  const queryClient = new QueryClient();

  await Promise.allSettled([
    queryClient.prefetchQuery({
      queryKey: queryKeys.categories.all,
      queryFn: async () => {
        const raw = await fetchPublicJson("/api/categories", 3600, ["categories"]);
        return Array.isArray(raw) ? raw.map(normalizeCategory) : [];
      },
      staleTime: 1000 * 60 * 60 * 24,
    }),
  ]);

  return queryClient;
}
