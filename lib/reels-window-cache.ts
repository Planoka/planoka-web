import type { ReelItem } from "@/types";

export const REELS_WINDOW_CACHE_KEY = "planoka_reels_window_v1";
const REELS_WINDOW_TTL_MS = 15 * 60 * 1000; // 15 minutes temporaire

export interface ReelsWindowCache {
  userId: string;
  sessionId: string;
  items: ReelItem[];
  resumeIndex: number;
  nextCursor: string | null;
  hasMore: boolean;
  savedAt: number;
  expiresAt: number;
}

export function readReelsWindowCache(userId?: string | null): ReelsWindowCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(REELS_WINDOW_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ReelsWindowCache;
    if (!parsed || !Array.isArray(parsed.items) || parsed.items.length === 0) {
      return null;
    }
    if (Date.now() > Number(parsed.expiresAt ?? 0)) {
      window.sessionStorage.removeItem(REELS_WINDOW_CACHE_KEY);
      return null;
    }
    if ((userId ?? "signed-out") !== parsed.userId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeReelsWindowCache(params: {
  userId?: string | null;
  sessionId: string;
  allItems: ReelItem[];
  currentIndex: number;
  nextCursor: string | null;
  hasMore: boolean;
}): void {
  if (typeof window === "undefined" || params.allItems.length === 0) return;

  // Garder uniquement les 2 derniers + le reel actuel + le prochain (max 4 items légers)
  const start = Math.max(0, params.currentIndex - 2);
  const end = Math.min(params.allItems.length, params.currentIndex + 2);
  const windowItems = params.allItems.slice(start, end);
  if (windowItems.length === 0) return;

  const currentInWindow = params.currentIndex - start;
  const nextInWindow =
    currentInWindow + 1 < windowItems.length ? currentInWindow + 1 : currentInWindow;

  const now = Date.now();
  const payload: ReelsWindowCache = {
    userId: params.userId ?? "signed-out",
    sessionId: params.sessionId,
    items: windowItems,
    resumeIndex: Math.max(0, nextInWindow),
    nextCursor: params.nextCursor,
    hasMore: params.hasMore,
    savedAt: now,
    expiresAt: now + REELS_WINDOW_TTL_MS,
  };

  try {
    window.sessionStorage.setItem(REELS_WINDOW_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearReelsWindowCache(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(REELS_WINDOW_CACHE_KEY);
  } catch {
    // Ignore storage access errors
  }
}
