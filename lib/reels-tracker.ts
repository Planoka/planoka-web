import { feedApi, IS_MOCK_MODE } from "@/lib/api";
import { generateUuid, getOrCreateFeedSessionId } from "@/lib/feed-session";
import type { FeedSource, ReelEventPayload, ReelEventType } from "@/types";

const MAX_BATCH_SIZE = 100;
const AUTO_FLUSH_COUNT = 15;
const FLUSH_INTERVAL_MS = 4000;

export interface TrackReelEventInput {
  planId: string;
  type: ReelEventType;
  sessionId?: string;
  watchMs?: number;
  durationMs?: number;
  mediaIndex?: number;
  source?: FeedSource;
}

export function clampWatchMs(watchMs?: number, durationMs?: number): number | undefined {
  if (typeof watchMs !== "number" || !Number.isFinite(watchMs)) return undefined;
  const safeWatch = Math.max(0, Math.round(watchMs));
  if (typeof durationMs === "number" && Number.isFinite(durationMs) && durationMs >= 0) {
    return Math.min(safeWatch, Math.round(durationMs));
  }
  return safeWatch;
}

export function buildReelEvent(input: TrackReelEventInput): ReelEventPayload {
  const safeDuration =
    typeof input.durationMs === "number" && Number.isFinite(input.durationMs) && input.durationMs >= 0
      ? Math.round(input.durationMs)
      : undefined;
  const safeWatch = clampWatchMs(input.watchMs, safeDuration);

  return {
    clientEventId: generateUuid(),
    planId: input.planId,
    type: input.type,
    sessionId: input.sessionId || getOrCreateFeedSessionId(),
    ...(safeWatch !== undefined ? { watchMs: safeWatch } : {}),
    ...(safeDuration !== undefined ? { durationMs: safeDuration } : {}),
    ...(typeof input.mediaIndex === "number" && input.mediaIndex >= 0
      ? { mediaIndex: Math.floor(input.mediaIndex) }
      : {}),
    ...(input.source ? { source: input.source } : {}),
  };
}

class ReelsEventTracker {
  private queue: ReelEventPayload[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private flushing = false;
  private listenersAttached = false;

  private ensureListeners() {
    if (this.listenersAttached || typeof window === "undefined") return;
    this.listenersAttached = true;

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        void this.flush();
      }
    };
    const handlePageHide = () => {
      void this.flush();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
  }

  track(input: TrackReelEventInput) {
    if (!input.planId || IS_MOCK_MODE) return;
    this.ensureListeners();

    this.queue.push(buildReelEvent(input));

    if (this.queue.length >= AUTO_FLUSH_COUNT) {
      void this.flush();
      return;
    }

    if (!this.timer) {
      this.timer = setTimeout(() => {
        this.timer = null;
        void this.flush();
      }, FLUSH_INTERVAL_MS);
    }
  }

  async flush(): Promise<void> {
    if (this.flushing || this.queue.length === 0 || IS_MOCK_MODE) return;

    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    this.flushing = true;
    try {
      while (this.queue.length > 0) {
        const batch = this.queue.splice(0, MAX_BATCH_SIZE);
        try {
          await feedApi.trackReelEvents({ events: batch });
        } catch (err) {
          console.warn("[Planoka ReelsTracker] Échec d'envoi des événements Reels:", err);
          // Ne pas re-empiler indéfiniment en cas d'erreur serveur/réseau pour ne pas bloquer le client
          break;
        }
      }
    } finally {
      this.flushing = false;
    }
  }
}

export const reelsTracker = new ReelsEventTracker();
