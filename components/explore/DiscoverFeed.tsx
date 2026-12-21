"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { AnimatePresence, m } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@clerk/nextjs";
import {
  Bookmark,
  MessageCircle,
  Share2,
  MapPin,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Compass,
  Volume2,
  VolumeX,
  Play,
  Loader2,
  AlertCircle,
  RefreshCw,
  Zap,
  Music2,
} from "lucide-react";
import { notify, resolveToastMessage } from "@/lib/notify";
import {
  cn,
  getCloudinaryImageUrl,
  getCloudinaryVideoPoster,
  getPlayableVideoSource,
} from "@/lib/utils";
import { getApiErrorMessage, IS_MOCK_MODE, musicApi, plansApi } from "@/lib/api";
import { DEFAULT_PHOTO_SLIDE_DURATION_MS } from "@/lib/constants";
import { getOrCreateReelsSessionId } from "@/lib/feed-session";
import { reelsTracker } from "@/lib/reels-tracker";
import { useCategories } from "@/hooks/useCategories";
import { resolvePlanCategoryMeta } from "@/lib/category-meta";
import type { Plan, ReelItem } from "@/types";
import { DiscoverCommentsSheet } from "./DiscoverCommentsSheet";
import { dur, ease, spring, stagger, useMotionLevel } from "@/lib/motion";

interface DiscoverFeedProps {
  reels: ReelItem[];
  initialIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
  onNewSession: () => void;
  onBack: () => void;
}

function reelToCommentPlan(item: ReelItem): Plan {
  return {
    id: item.planId,
    user_id: item.author?.id ?? "",
    categorie_id: item.categories[0]?.id ?? item.categoryIds?.[0] ?? "",
    titre: item.title,
    description: "",
    ville: item.ville,
    image_url: item.media[0]?.posterUrl ?? item.media[0]?.url ?? null,
    video_url: item.reelFormat === "VIDEO" ? (item.media.find((media) => media.type === "VIDEO")?.url ?? null) : null,
    media_type: item.reelFormat === "VIDEO" ? "video" : "image",
    boosts_count: item.counters.boosts,
    comments_count: item.counters.comments,
    shares_count: item.counters.shares,
    status: "active",
    is_featured: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    author: item.author,
    categories: item.categories,
    category: item.categories[0],
  };
}

export function DiscoverFeed({
  reels,
  initialIndex = 0,
  onActiveIndexChange,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  onNewSession,
  onBack,
}: DiscoverFeedProps) {
  const t = useTranslations("explore");
  const locale = useLocale();
  const { isSignedIn } = useAuth();
  const { data: categories = [] } = useCategories();

  const safeInitialIndex = Math.min(Math.max(0, initialIndex), Math.max(0, reels.length - 1));
  const [currentIndex, setCurrentIndex] = useState(safeInitialIndex);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [videoLoading, setVideoLoading] = useState(
    reels[safeInitialIndex]?.reelFormat === "VIDEO"
  );
  const [videoErrorPlanId, setVideoErrorPlanId] = useState<string | null>(null);
  const [slideByPlan, setSlideByPlan] = useState<Record<string, number>>({});
  const [localStateByPlan, setLocalStateByPlan] = useState<
    Record<string, { boosted?: boolean; boosts?: number; favorited?: boolean; shares?: number }>
  >({});
  const [pendingActionByPlan, setPendingActionByPlan] = useState<Record<string, boolean>>({});
  const [heartBurstPlanId, setHeartBurstPlanId] = useState<string | null>(null);
  const [expandedDescByPlan, setExpandedDescByPlan] = useState<Record<string, boolean>>({});
  const [commentsPlan, setCommentsPlan] = useState<Plan | null>(null);
  const [pageVisible, setPageVisible] = useState(true);
  const playVideo = useCallback((video: HTMLVideoElement, planId: string) => {
    void video.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setVideoLoading(false);
      setVideoErrorPlanId(planId);
    });
  }, []);
  const motionLevel = useMotionLevel();
  const prefersReducedMotion = motionLevel === "off";

  const containerRef = useRef<HTMLDivElement>(null);
  const activeVideoRef = useRef<HTMLVideoElement>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastTapRef = useRef<{ time: number; planId: string }>({ time: 0, planId: "" });
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartBurstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const photoSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const isLongPressRef = useRef(false);

  const impressedRef = useRef<Set<string>>(new Set());
  const viewedRef = useRef<Set<string>>(new Set());
  const completedRef = useRef<Set<string>>(new Set());
  const activeStartMsRef = useRef<number>(0);
  const appliedInitialScrollRef = useRef(false);

  useEffect(() => {
    const container = containerRef.current;
    if (appliedInitialScrollRef.current || !container || safeInitialIndex <= 0) return;
    if (container.clientHeight > 0 && reels.length > safeInitialIndex) {
      appliedInitialScrollRef.current = true;
      container.scrollTop = safeInitialIndex * container.clientHeight;
      setCurrentIndex(safeInitialIndex);
    }
  }, [safeInitialIndex, reels.length]);

  useEffect(() => {
    if (reels.length > 0) {
      onActiveIndexChange?.(currentIndex);
    }
  }, [currentIndex, reels.length, onActiveIndexChange]);

  useEffect(() => {
    const updateVisibility = () => setPageVisible(document.visibilityState === "visible");
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
      if (heartBurstTimerRef.current) clearTimeout(heartBurstTimerRef.current);
      void reelsTracker.flush();
    };
  }, []);

  const currentReel = reels[currentIndex];

  useEffect(() => {
    if (hasMore && !isLoadingMore && onLoadMore && reels.length > 0 && currentIndex >= reels.length - 2) {
      onLoadMore();
    }
    const nextReel = reels[currentIndex + 1];
    const nextPoster = nextReel?.media[0]?.posterUrl ?? nextReel?.media[0]?.url;
    if (nextPoster && typeof window !== "undefined") {
      const img = new window.Image();
      img.src = nextPoster;
    }
  }, [currentIndex, hasMore, isLoadingMore, onLoadMore, reels]);

  useEffect(() => {
    if (!currentReel) return;
    activeStartMsRef.current = Date.now();
    const sessionId = getOrCreateReelsSessionId();

    if (!impressedRef.current.has(currentReel.planId)) {
      impressedRef.current.add(currentReel.planId);
      reelsTracker.track({
        planId: currentReel.planId,
        type: "IMPRESSION",
        sessionId,
        source: currentReel.source,
      });
    }

    if (currentReel.reelFormat === "PHOTOS" && !viewedRef.current.has(currentReel.planId)) {
      viewedRef.current.add(currentReel.planId);
      reelsTracker.track({
        planId: currentReel.planId,
        type: "VIEW",
        sessionId,
        mediaIndex: slideByPlan[currentReel.planId] ?? 0,
        source: currentReel.source,
      });
    }
  }, [currentReel, slideByPlan]);

  useEffect(() => {
    if (!currentReel || currentReel.reelFormat !== "PHOTOS") return;
    if (paused || !pageVisible || prefersReducedMotion || currentReel.media.length <= 1) return;

    const currentSlideIdx = Math.min(
      slideByPlan[currentReel.planId] ?? 0,
      currentReel.media.length - 1
    );
    const activeMedia = currentReel.media[currentSlideIdx];
    const slideDuration = activeMedia?.durationMs ?? DEFAULT_PHOTO_SLIDE_DURATION_MS;
    const sessionId = getOrCreateReelsSessionId();

    const timer = setTimeout(() => {
      const nextIdx = currentSlideIdx + 1;
      if (nextIdx >= currentReel.media.length) {
        if (!completedRef.current.has(currentReel.planId)) {
          completedRef.current.add(currentReel.planId);
          reelsTracker.track({
            planId: currentReel.planId,
            type: "COMPLETE",
            sessionId,
            watchMs: Date.now() - activeStartMsRef.current,
            durationMs: currentReel.media.length * slideDuration,
            mediaIndex: currentSlideIdx,
            source: currentReel.source,
          });
        } else {
          reelsTracker.track({
            planId: currentReel.planId,
            type: "REPLAY",
            sessionId,
            mediaIndex: 0,
            source: currentReel.source,
          });
        }
        setSlideByPlan((prev) => ({ ...prev, [currentReel.planId]: 0 }));
      } else {
        setSlideByPlan((prev) => ({ ...prev, [currentReel.planId]: nextIdx }));
        reelsTracker.track({
          planId: currentReel.planId,
          type: "SLIDE_ADVANCE",
          sessionId,
          mediaIndex: nextIdx,
          source: currentReel.source,
        });
      }
    }, slideDuration);

    return () => clearTimeout(timer);
  }, [currentReel, pageVisible, paused, prefersReducedMotion, slideByPlan]);

  useEffect(() => {
    const audio = musicAudioRef.current;
    if (!audio) return;

    const track = currentReel?.music?.trackId ? currentReel.music : null;
    if (!track || IS_MOCK_MODE) {
      audio.pause();
      return;
    }

    const nextSrc = musicApi.getStreamUrl(track.trackId);
    if (audio.dataset.trackId !== track.trackId) {
      audio.pause();
      audio.dataset.trackId = track.trackId;
      audio.src = nextSrc;
      const startSec = Math.max(0, track.startSec ?? 0);
      const applyStart = () => {
        if (startSec > 0 && Number.isFinite(audio.duration) && startSec < audio.duration) {
          audio.currentTime = startSec;
        }
      };
      audio.addEventListener("loadedmetadata", applyStart, { once: true });
    }

    audio.muted = muted;
    audio.volume =
      currentReel?.reelFormat === "VIDEO" && !track.muteVideoAudio ? 0.25 : 0.9;

    if (!pageVisible || paused || muted) {
      audio.pause();
    } else {
      void audio.play().catch(() => undefined);
    }
  }, [currentReel, muted, pageVisible, paused]);

  useEffect(() => {
    const audioEl = musicAudioRef.current;
    return () => {
      if (audioEl) {
        audioEl.pause();
        audioEl.src = "";
      }
    };
  }, []);

  useEffect(() => {
    const video = activeVideoRef.current;
    if (!video) return;
    if (!pageVisible || paused) {
      video.pause();
    } else if (currentReel?.reelFormat === "VIDEO") {
      playVideo(video, currentReel.planId);
    }
  }, [currentReel, pageVisible, paused, playVideo]);

  const emitSkipIfApplicable = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (toIndex <= fromIndex) return;
      const skippedItem = reels[fromIndex];
      if (!skippedItem) return;
      if (!viewedRef.current.has(skippedItem.planId)) return;
      if (completedRef.current.has(skippedItem.planId)) return;

      const media0 = skippedItem.media[0];
      const durationMs =
        skippedItem.reelFormat === "VIDEO"
          ? media0?.durationMs ??
            (activeVideoRef.current?.duration
              ? Math.round(activeVideoRef.current.duration * 1000)
              : undefined)
          : skippedItem.media.reduce(
              (acc, m) => acc + (m.durationMs ?? DEFAULT_PHOTO_SLIDE_DURATION_MS),
              0
            );

      reelsTracker.track({
        planId: skippedItem.planId,
        type: "SKIP",
        sessionId: getOrCreateReelsSessionId(),
        watchMs: Date.now() - activeStartMsRef.current,
        durationMs,
        mediaIndex: slideByPlan[skippedItem.planId] ?? 0,
        source: skippedItem.source,
      });
    },
    [reels, slideByPlan]
  );

  const scrollToReelIndex = useCallback(
    (nextIndex: number) => {
      const container = containerRef.current;
      if (!container || nextIndex < 0 || nextIndex >= reels.length) return;
      emitSkipIfApplicable(currentIndex, nextIndex);
      container.scrollTo({
        top: nextIndex * container.clientHeight,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    },
    [currentIndex, emitSkipIfApplicable, prefersReducedMotion, reels.length]
  );

  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container || container.clientHeight === 0) return;
    const newIndex = Math.round(container.scrollTop / container.clientHeight);
    if (newIndex !== currentIndex && newIndex >= 0 && newIndex < reels.length) {
      emitSkipIfApplicable(currentIndex, newIndex);
      setCurrentIndex(newIndex);
      setPaused(false);
      setVideoLoading(reels[newIndex]?.reelFormat === "VIDEO");
    }
  }, [currentIndex, emitSkipIfApplicable, reels]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  const changePhotoSlide = useCallback(
    (reel: ReelItem, delta: -1 | 1) => {
      if (reel.media.length <= 1) return;
      const cur = Math.min(slideByPlan[reel.planId] ?? 0, reel.media.length - 1);
      const next = (cur + delta + reel.media.length) % reel.media.length;
      setSlideByPlan((prev) => ({ ...prev, [reel.planId]: next }));

      const sessionId = getOrCreateReelsSessionId();
      reelsTracker.track({
        planId: reel.planId,
        type: "SLIDE_ADVANCE",
        sessionId,
        mediaIndex: next,
        source: reel.source,
      });

      if (cur === reel.media.length - 1 && delta === 1 && !completedRef.current.has(reel.planId)) {
        completedRef.current.add(reel.planId);
        reelsTracker.track({
          planId: reel.planId,
          type: "COMPLETE",
          sessionId,
          watchMs: Date.now() - activeStartMsRef.current,
          mediaIndex: cur,
          source: reel.source,
        });
      }
    },
    [slideByPlan]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (commentsPlan) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        scrollToReelIndex(currentIndex + 1);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        scrollToReelIndex(currentIndex - 1);
      } else if (e.key === "ArrowRight" && currentReel?.reelFormat === "PHOTOS") {
        e.preventDefault();
        changePhotoSlide(currentReel, 1);
      } else if (e.key === "ArrowLeft" && currentReel?.reelFormat === "PHOTOS") {
        e.preventDefault();
        changePhotoSlide(currentReel, -1);
      } else if (e.key === " ") {
        e.preventDefault();
        if (currentReel?.reelFormat === "VIDEO" && activeVideoRef.current) {
          if (activeVideoRef.current.paused) {
            playVideo(activeVideoRef.current, currentReel.planId);
            setPaused(false);
          } else {
            activeVideoRef.current.pause();
            setPaused(true);
          }
        } else {
          setPaused((p) => !p);
        }
      } else if (e.key === "m" || e.key === "M") {
        setMuted((m) => !m);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [changePhotoSlide, commentsPlan, currentIndex, currentReel, playVideo, scrollToReelIndex]);

  const getEffectiveState = useCallback(
    (item: ReelItem) => {
      const override = localStateByPlan[item.planId];
      return {
        boosted: override?.boosted ?? item.viewerState.boosted,
        boosts: override?.boosts ?? item.counters.boosts,
        favorited: override?.favorited ?? item.viewerState.favorited,
        shares: override?.shares ?? item.counters.shares,
      };
    },
    [localStateByPlan]
  );

  const handleLike = useCallback(
    async (item: ReelItem) => {
      if (!IS_MOCK_MODE && !isSignedIn) {
        notify.info("signInToLike");
        return;
      }
      if (pendingActionByPlan[`like:${item.planId}`]) return;

      setPendingActionByPlan((p) => ({ ...p, [`like:${item.planId}`]: true }));
      try {
        if (!IS_MOCK_MODE) {
          await plansApi.boost(item.planId);
        }
        const cur = getEffectiveState(item);
        const nextBoosted = !cur.boosted;
        setLocalStateByPlan((prev) => ({
          ...prev,
          [item.planId]: {
            ...prev[item.planId],
            boosted: nextBoosted,
            boosts: Math.max(0, cur.boosts + (nextBoosted ? 1 : -1)),
          },
        }));
        if (nextBoosted) {
          reelsTracker.track({
            planId: item.planId,
            type: "BOOST",
            sessionId: getOrCreateReelsSessionId(),
            source: item.source,
          });
        }
      } catch (err) {
        notify.errorMessage(
          getApiErrorMessage(err, resolveToastMessage("likeError"))
        );
      } finally {
        setPendingActionByPlan((p) => ({ ...p, [`like:${item.planId}`]: false }));
      }
    },
    [getEffectiveState, isSignedIn, pendingActionByPlan]
  );

  const handleFavorite = useCallback(
    async (item: ReelItem) => {
      if (!IS_MOCK_MODE && !isSignedIn) {
        notify.info("signInToSave");
        return;
      }
      if (pendingActionByPlan[`fav:${item.planId}`]) return;

      setPendingActionByPlan((p) => ({ ...p, [`fav:${item.planId}`]: true }));
      try {
        if (!IS_MOCK_MODE) {
          await plansApi.favorite(item.planId);
        }
        const cur = getEffectiveState(item);
        const nextFav = !cur.favorited;
        setLocalStateByPlan((prev) => ({
          ...prev,
          [item.planId]: {
            ...prev[item.planId],
            favorited: nextFav,
          },
        }));
        if (nextFav) {
          reelsTracker.track({
            planId: item.planId,
            type: "FAVORITE",
            sessionId: getOrCreateReelsSessionId(),
            source: item.source,
          });
        }
      } catch (err) {
        notify.errorMessage(getApiErrorMessage(err, resolveToastMessage("favoriteError")));
      } finally {
        setPendingActionByPlan((p) => ({ ...p, [`fav:${item.planId}`]: false }));
      }
    },
    [getEffectiveState, isSignedIn, pendingActionByPlan]
  );

  const handleShare = useCallback(
    async (item: ReelItem) => {
      const shareUrl = `${window.location.origin}/${locale}/plans/${item.planId}`;
      if (isSignedIn && !IS_MOCK_MODE) {
        try {
          await plansApi.share(item.planId);
          const cur = getEffectiveState(item);
          setLocalStateByPlan((prev) => ({
            ...prev,
            [item.planId]: {
              ...prev[item.planId],
              shares: cur.shares + 1,
            },
          }));
          reelsTracker.track({
            planId: item.planId,
            type: "SHARE",
            sessionId: getOrCreateReelsSessionId(),
            source: item.source,
          });
        } catch (err) {
          notify.errorMessage(getApiErrorMessage(err, resolveToastMessage("shareError")));
        }
      }

      if (navigator.share) {
        try {
          await navigator.share({
            title: item.title,
            text: item.ville,
            url: shareUrl,
          });
          return;
        } catch {
          return;
        }
      }
      try {
        await navigator.clipboard.writeText(shareUrl);
        notify.success("linkCopied");
      } catch {
        notify.error("linkCopyFailed");
      }
    },
    [getEffectiveState, isSignedIn, locale]
  );

  const handleSlideTap = (e: React.MouseEvent, item: ReelItem) => {
    const now = e.timeStamp;
    const isDoubleTap =
      now - lastTapRef.current.time < 280 && lastTapRef.current.planId === item.planId;

    if (isDoubleTap) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = { time: 0, planId: "" };
      if (!prefersReducedMotion) {
        setHeartBurstPlanId(item.planId);
        if (heartBurstTimerRef.current) clearTimeout(heartBurstTimerRef.current);
        heartBurstTimerRef.current = setTimeout(
          () => setHeartBurstPlanId((prev) => (prev === item.planId ? null : prev)),
          700
        );
      }
      if (!getEffectiveState(item).boosted) {
        void handleLike(item);
      }
      return;
    }

    lastTapRef.current = { time: now, planId: item.planId };
    if (item.reelFormat === "VIDEO" && activeVideoRef.current) {
      const videoEl = activeVideoRef.current;
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = setTimeout(() => {
        if (videoEl.paused) {
          playVideo(videoEl, item.planId);
          setPaused(false);
        } else {
          videoEl.pause();
          setPaused(true);
        }
      }, 240);
    }
  };

  if (reels.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-[var(--color-bg-page)] px-6">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-[var(--color-primary-light)]">
          <Compass size={40} className="text-[var(--color-primary)]" />
        </div>
        <h2 className="text-xl font-bold text-[var(--color-text-primary)]">{t("noMorePlans")}</h2>
        <p className="text-center text-sm text-[var(--color-text-tertiary)]">
          {t("noMorePlansDesc")}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={onNewSession}
            className="interactive-btn rounded-full bg-[var(--color-primary)]/12 px-5 py-2.5 text-sm font-semibold text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary)]/20"
          >
            {t("retry")}
          </button>
          <button
            type="button"
            onClick={onBack}
            className="interactive-btn rounded-full bg-[var(--color-bg-surface)] px-5 py-2.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
          >
            {t("backToMap")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full bg-black" role="region" aria-label="Lecteur Reels Planoka">
      <button
        type="button"
        onClick={onBack}
        className="interactive absolute top-[calc(env(safe-area-inset-top)+1rem)] left-4 z-50 flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md hover:bg-black/65 md:h-10 md:w-10"
        aria-label={t("backToMap")}
      >
        <ArrowLeft size={20} />
      </button>

      <div className="absolute top-[calc(env(safe-area-inset-top)+1rem)] right-4 z-50 flex items-center gap-2">
        {(currentReel?.reelFormat === "VIDEO" || Boolean(currentReel?.music?.trackId)) && (
          <button
            type="button"
            onClick={() => {
              const nextMuted = !muted;
              setMuted(nextMuted);
              const audio = musicAudioRef.current;
              if (audio && currentReel?.music?.trackId && !IS_MOCK_MODE) {
                audio.muted = nextMuted;
                if (!nextMuted && !paused) {
                  void audio.play().catch(() => undefined);
                } else {
                  audio.pause();
                }
              }
            }}
            aria-pressed={muted}
            aria-label={muted ? "Activer le son" : "Couper le son"}
            className="interactive flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md hover:bg-black/70 md:h-10 md:w-10"
          >
            <AnimatePresence mode="wait" initial={false}>
              <m.span
                key={muted ? "muted" : "sound"}
                initial={{ opacity: 0, rotate: motionLevel === "off" ? 0 : muted ? -12 : 12 }}
                animate={{
                  opacity: 1,
                  rotate: motionLevel === "off" ? 0 : muted ? 0 : 12,
                  scale: motionLevel === "off" || muted ? 1 : 1.08,
                }}
                exit={{
                  opacity: 0,
                  rotate: motionLevel === "off" ? 0 : muted ? 12 : -12,
                }}
                transition={{
                  duration: motionLevel === "off" ? dur.micro : dur.base,
                  ease: ease.standard,
                }}
              >
                {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </m.span>
            </AnimatePresence>
          </button>
        )}
      </div>

      <div className="absolute top-1/2 right-5 z-40 hidden -translate-y-1/2 flex-col gap-2 md:flex">
        <button
          type="button"
          disabled={currentIndex === 0}
          onClick={() => scrollToReelIndex(currentIndex - 1)}
          aria-label="Reel précédent"
          className="interactive flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md hover:bg-white/20 disabled:opacity-30"
        >
          <ChevronUp size={20} />
        </button>
        <button
          type="button"
          disabled={currentIndex >= reels.length - 1}
          onClick={() => scrollToReelIndex(currentIndex + 1)}
          aria-label="Reel suivant"
          className="interactive flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md hover:bg-white/20 disabled:opacity-30"
        >
          <ChevronDown size={20} />
        </button>
      </div>

      <div
        ref={containerRef}
        className="no-scrollbar h-full overscroll-none snap-y snap-mandatory overflow-y-scroll bg-neutral-950"
      >
        {reels.map((item, index) => {
          const cat = resolvePlanCategoryMeta(
            {
              categorie_id: item.categories[0]?.id ?? item.categoryIds?.[0] ?? "",
              category: item.categories[0],
            },
            categories,
            locale
          );
          const state = getEffectiveState(item);
          const isCurrent = index === currentIndex;
          const isVisible = Math.abs(index - currentIndex) <= 1;

          const primaryVideo =
            item.reelFormat === "VIDEO"
              ? item.media.find((media) => media.type === "VIDEO")
              : undefined;
          const videoSrc = primaryVideo ? getPlayableVideoSource(primaryVideo) : undefined;
          const videoPoster = primaryVideo
            ? primaryVideo.posterUrl ||
              getCloudinaryVideoPoster(primaryVideo.url) ||
              undefined
            : undefined;

          const activePhotoIdx = Math.min(
            slideByPlan[item.planId] ?? 0,
            Math.max(0, item.media.length - 1)
          );
          const activePhoto = item.reelFormat === "PHOTOS" ? item.media[activePhotoIdx] : undefined;
          const activePhotoUrl = activePhoto
            ? getCloudinaryImageUrl(activePhoto.url, 1080) ?? activePhoto.url
            : undefined;

          const backdropSrc = videoPoster ?? activePhotoUrl;

          if (!isVisible) {
            return (
              <div
                key={item.planId}
                aria-hidden="true"
                className="h-full w-full snap-start snap-always"
              />
            );
          }

          return (
            <div
              key={item.planId}
              onClick={(e) => handleSlideTap(e, item)}
              onPointerDown={(event) => {
                if (!isCurrent || item.reelFormat !== "PHOTOS") return;
                const target = event.target;
                if (target instanceof HTMLElement && target.closest("button, a")) return;
                isLongPressRef.current = false;
                holdTimerRef.current = setTimeout(() => {
                  isLongPressRef.current = true;
                  setPaused(true);
                }, 180);
              }}
              onPointerUp={() => {
                if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
                if (isLongPressRef.current) {
                  setPaused(false);
                  isLongPressRef.current = false;
                }
              }}
              onPointerCancel={() => {
                if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
                setPaused(false);
                isLongPressRef.current = false;
              }}
              className="relative flex h-full w-full snap-start snap-always items-center justify-center select-none md:grid md:grid-cols-[1fr_minmax(0,420px)_1fr] md:items-stretch md:gap-4 md:px-4 md:py-4"
            >
              {/* ── DESKTOP LEFT PANEL : Rapproché de la carte centrée ── */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="hidden w-full max-w-[260px] flex-col justify-end justify-self-end self-end pb-6 text-left md:flex"
              >
                {item.author && (
                  <Link
                    href={`/${locale}/users/${item.author.id}`}
                    className="mb-3 inline-flex items-center gap-2.5 hover:opacity-85"
                  >
                    <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border-2 border-white/50">
                      {item.author.avatar_url ? (
                        <Image
                          src={item.author.avatar_url}
                          alt={item.author.nom}
                          fill
                          className="object-cover"
                          sizes="40px"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[var(--color-primary)] text-xs font-bold text-white">
                          {item.author.nom.charAt(0)}
                        </div>
                      )}
                    </div>
                    <span className="truncate text-sm font-semibold text-white">
                      {item.author.nom}
                    </span>
                  </Link>
                )}

                <Link
                  href={`/${locale}/plans/${item.planId}`}
                  onClick={() => {
                    reelsTracker.track({
                      planId: item.planId,
                      type: "PLAN_CLICK",
                      sessionId: getOrCreateReelsSessionId(),
                      mediaIndex: activePhotoIdx,
                      source: item.source,
                    });
                  }}
                  className="mb-2 block text-xl font-bold leading-snug text-white transition-colors hover:text-[var(--color-primary)] xl:text-2xl"
                >
                  {item.title}
                </Link>

                <div className="mb-2.5 flex flex-wrap items-center gap-2">
                  <span className="flex items-center gap-1 text-xs text-white/80">
                    <MapPin size={12} />
                    {item.ville}
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                    style={{ backgroundColor: `${cat.color}CC` }}
                  >
                    {cat.label}
                  </span>
                </div>

                {item.music?.trackId && (
                  <div className="mb-2.5 inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur-md">
                    <Music2 size={12} className="shrink-0 text-[var(--color-primary)]" />
                    <span className="truncate">
                      {item.music.title} · {item.music.artist}
                    </span>
                  </div>
                )}

                {item.description && (() => {
                  const isExpanded = Boolean(expandedDescByPlan[item.planId]);
                  const isLong = item.description.length > 110;
                  const shownDesc =
                    !isExpanded && isLong
                      ? `${item.description.slice(0, 110).trimEnd()}…`
                      : item.description;
                  return (
                    <p className="text-xs leading-relaxed text-white/80 break-words [overflow-wrap:anywhere]">
                      {shownDesc}
                      {isLong && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDescByPlan((prev) => ({
                              ...prev,
                              [item.planId]: !isExpanded,
                            }))
                          }
                          className="ml-1.5 inline cursor-pointer font-semibold text-[var(--color-primary)] hover:underline"
                        >
                          {isExpanded
                            ? locale === "en"
                              ? "See less"
                              : "Voir moins"
                            : locale === "en"
                              ? "See more"
                              : "Voir plus"}
                        </button>
                      )}
                    </p>
                  );
                })()}
              </div>

              <div
                onTouchStart={(e) => {
                  if (item.reelFormat !== "PHOTOS" || item.media.length <= 1) return;
                  const touch = e.touches[0];
                  if (touch) {
                    photoSwipeStartRef.current = { x: touch.clientX, y: touch.clientY };
                  }
                }}
                onTouchEnd={(e) => {
                  const start = photoSwipeStartRef.current;
                  photoSwipeStartRef.current = null;
                  if (!start || item.reelFormat !== "PHOTOS" || item.media.length <= 1) return;
                  const touch = e.changedTouches[0];
                  if (!touch) return;
                  const dx = touch.clientX - start.x;
                  const dy = touch.clientY - start.y;
                  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
                    e.stopPropagation();
                    changePhotoSlide(item, dx < 0 ? 1 : -1);
                  }
                }}
                data-protect-media="true"
                onContextMenu={(e) => e.preventDefault()}
                className="relative h-full w-full overflow-hidden bg-black select-none md:w-full md:max-w-[420px] md:justify-self-center md:rounded-3xl md:border md:border-white/15 md:shadow-2xl"
              >
                {isVisible && backdropSrc && (
                  <Image
                    src={backdropSrc}
                    alt=""
                    fill
                    aria-hidden="true"
                    draggable={false}
                    className="pointer-events-none scale-110 object-cover opacity-35 blur-2xl"
                    sizes="(max-width: 768px) 100vw, 460px"
                  />
                )}

                {item.reelFormat === "VIDEO" && (
                  <>
                    {isVisible && videoPoster && (
                      <Image
                        src={videoPoster}
                        alt={item.title}
                        fill
                        draggable={false}
                        className="pointer-events-none relative z-10 object-contain object-center"
                        sizes="(max-width: 768px) 100vw, 460px"
                        priority={index <= currentIndex + 1}
                      />
                    )}
                    {isCurrent && videoSrc && videoErrorPlanId !== item.planId ? (
                      <video
                        ref={activeVideoRef}
                        src={videoSrc}
                        poster={videoPoster}
                        autoPlay
                        muted={muted || Boolean(item.music?.trackId && item.music.muteVideoAudio)}
                        playsInline
                        controlsList="nodownload"
                        disablePictureInPicture
                        onContextMenu={(e) => e.preventDefault()}
                        preload="auto"
                        onLoadStart={() => setVideoLoading(true)}
                        onWaiting={() => setVideoLoading(true)}
                        onCanPlay={() => setVideoLoading(false)}
                        onPlaying={() => {
                          setVideoLoading(false);
                          setPaused(false);
                          if (!viewedRef.current.has(item.planId)) {
                            viewedRef.current.add(item.planId);
                            reelsTracker.track({
                              planId: item.planId,
                              type: "VIEW",
                              sessionId: getOrCreateReelsSessionId(),
                              durationMs: primaryVideo?.durationMs,
                              source: item.source,
                            });
                          }
                        }}
                        onEnded={() => {
                          const videoEl = activeVideoRef.current;
                          const durationMs =
                            primaryVideo?.durationMs ??
                            (videoEl?.duration ? Math.round(videoEl.duration * 1000) : undefined);

                          if (!completedRef.current.has(item.planId)) {
                            completedRef.current.add(item.planId);
                            reelsTracker.track({
                              planId: item.planId,
                              type: "COMPLETE",
                              sessionId: getOrCreateReelsSessionId(),
                              watchMs: durationMs ?? Date.now() - activeStartMsRef.current,
                              durationMs,
                              source: item.source,
                            });
                          } else {
                            reelsTracker.track({
                              planId: item.planId,
                              type: "REPLAY",
                              sessionId: getOrCreateReelsSessionId(),
                              durationMs,
                              source: item.source,
                            });
                          }

                          if (videoEl) {
                            videoEl.currentTime = 0;
                            playVideo(videoEl, item.planId);
                          }
                        }}
                        onError={() => {
                          setVideoLoading(false);
                          setVideoErrorPlanId(item.planId);
                        }}
                        className={`relative z-20 h-full w-full object-contain object-center transition-opacity duration-200 ${
                          videoLoading ? "opacity-0" : "opacity-100"
                        }`}
                      />
                    ) : null}

                    {isCurrent && videoSrc && videoLoading && videoErrorPlanId !== item.planId && (
                      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                        <Loader2 className="h-10 w-10 animate-spin text-white/80" />
                      </div>
                    )}

                    {isCurrent && (!videoSrc || videoErrorPlanId === item.planId) && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/75 px-6 text-center text-white"
                      >
                        <AlertCircle className="h-9 w-9 text-red-400" />
                        <p className="text-sm font-medium text-white/85">
                          {t("videoPlaybackFailed")}
                        </p>
                        {videoSrc && (
                          <button
                            type="button"
                            onClick={() => setVideoErrorPlanId(null)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-white"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            {t("retry")}
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}

                {item.reelFormat === "PHOTOS" && isVisible && activePhotoUrl && (
                  <>
                    <Image
                      src={activePhotoUrl}
                      alt={`${item.title} (${activePhotoIdx + 1}/${item.media.length})`}
                      fill
                      draggable={false}
                      className="pointer-events-none relative z-10 object-contain object-center"
                      sizes="(max-width: 768px) 100vw, 460px"
                      priority={index <= 1}
                    />

                    {item.media.length > 1 && (
                      <>
                        <div className="pointer-events-none absolute top-3 right-3 left-3 z-30 flex gap-1">
                          {item.media.map((_, idx) => (
                            <div
                              key={idx}
                              className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"
                            >
                              <div
                                className={cn(
                                  "h-full origin-left rounded-full bg-white",
                                  idx < activePhotoIdx && "scale-x-100",
                                  idx > activePhotoIdx && "scale-x-0",
                                  idx === activePhotoIdx &&
                                    !prefersReducedMotion &&
                                    "reel-progress-active",
                                  (paused || !pageVisible) && "reel-progress-paused"
                                )}
                                style={{
                                  animationDuration: `${
                                    item.media[idx]?.durationMs ?? DEFAULT_PHOTO_SLIDE_DURATION_MS
                                  }ms`,
                                }}
                              />
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            changePhotoSlide(item, -1);
                          }}
                          aria-label="Diapositive précédente"
                          className="absolute top-1/2 left-2.5 z-30 hidden h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65 active:scale-90 md:flex"
                        >
                          <ChevronLeft size={18} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            changePhotoSlide(item, 1);
                          }}
                          aria-label="Diapositive suivante"
                          className="absolute top-1/2 right-2.5 z-30 hidden h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65 active:scale-90 md:flex"
                        >
                          <ChevronRight size={18} />
                        </button>
                      </>
                    )}
                  </>
                )}

                <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-black/85 via-black/15 to-black/30" />

                {isCurrent && paused && (
                  <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md">
                      <Play size={28} className="ml-1 fill-white" />
                    </div>
                  </div>
                )}

                {!prefersReducedMotion && heartBurstPlanId === item.planId && (
                  <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                    <m.div
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: [0, 1, 0], scale: [0.6, 1.2, 1.5] }}
                      transition={{ duration: 0.65, ease: ease.standard }}
                    >
                      <Zap size={88} className="fill-[var(--color-primary)] text-[var(--color-primary)] drop-shadow-2xl" />
                    </m.div>
                  </div>
                )}

                <m.div
                  onClick={(e) => e.stopPropagation()}
                  initial={false}
                  animate={isCurrent ? "visible" : "hidden"}
                  variants={{
                    hidden: motionLevel === "off" ? { opacity: 0 } : { opacity: 0, y: 8 },
                    visible: {
                      opacity: 1,
                      y: motionLevel === "off" ? 0 : 0,
                      transition:
                        motionLevel === "off"
                          ? { duration: dur.micro }
                          : { ...spring.soft, staggerChildren: stagger },
                    },
                  }}
                  aria-hidden={!isCurrent}
                  style={{ pointerEvents: isCurrent ? "auto" : "none" }}
                  className="absolute right-3 bottom-4 z-30 flex flex-col items-center gap-4 md:hidden"
                >
                  <m.button
                    type="button"
                    variants={{
                      hidden: motionLevel === "off" ? { opacity: 0 } : { opacity: 0, y: 8 },
                      visible: { opacity: 1, y: 0 },
                    }}
                    whileTap={motionLevel === "off" ? undefined : { scale: 0.92 }}
                    disabled={pendingActionByPlan[`like:${item.planId}`]}
                    aria-busy={pendingActionByPlan[`like:${item.planId}`] || undefined}
                    aria-pressed={state.boosted}
                    onClick={() => void handleLike(item)}
                    className="interactive flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-full text-white"
                    aria-label="J'aime"
                  >
                    <Zap
                      size={27}
                      className={cn(
                        "transition-[transform,color] duration-150 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]",
                        state.boosted
                          ? "scale-110 fill-[var(--color-primary)] text-[var(--color-primary)]"
                          : "text-white"
                      )}
                    />
                    <span className="text-xs font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                      {state.boosts}
                    </span>
                  </m.button>

                  <m.button
                    type="button"
                    variants={{
                      hidden: motionLevel === "off" ? { opacity: 0 } : { opacity: 0, y: 8 },
                      visible: { opacity: 1, y: 0 },
                    }}
                    whileTap={motionLevel === "off" ? undefined : { scale: 0.92 }}
                    onClick={() => setCommentsPlan(reelToCommentPlan(item))}
                    className="interactive flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-full text-white"
                    aria-label="Commentaires"
                  >
                    <MessageCircle
                      size={26}
                      className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                    />
                    <span className="text-xs font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                      {item.counters.comments}
                    </span>
                  </m.button>

                  <m.button
                    type="button"
                    variants={{
                      hidden: motionLevel === "off" ? { opacity: 0 } : { opacity: 0, y: 8 },
                      visible: { opacity: 1, y: 0 },
                    }}
                    whileTap={motionLevel === "off" ? undefined : { scale: 0.92 }}
                    disabled={pendingActionByPlan[`fav:${item.planId}`]}
                    aria-busy={pendingActionByPlan[`fav:${item.planId}`] || undefined}
                    aria-pressed={state.favorited}
                    onClick={() => void handleFavorite(item)}
                    className="interactive flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-full text-white"
                    aria-label="Sauvegarder"
                  >
                    <Bookmark
                      size={26}
                      className={cn(
                        "transition-[transform,color] duration-150 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]",
                        state.favorited
                          ? "scale-110 fill-[var(--color-primary)] text-[var(--color-primary)]"
                          : "text-white"
                      )}
                    />
                  </m.button>

                  <m.button
                    type="button"
                    variants={{
                      hidden: motionLevel === "off" ? { opacity: 0 } : { opacity: 0, y: 8 },
                      visible: { opacity: 1, y: 0 },
                    }}
                    whileTap={motionLevel === "off" ? undefined : { scale: 0.92 }}
                    onClick={() => void handleShare(item)}
                    className="interactive flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-full text-white"
                    aria-label="Partager"
                  >
                    <Share2
                      size={25}
                      className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                    />
                    <span className="text-xs font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                      {state.shares}
                    </span>
                  </m.button>
                </m.div>

                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-16 bottom-4 left-0 z-20 px-4 md:hidden"
                >
                  {item.author && (
                    <Link
                      href={`/${locale}/users/${item.author.id}`}
                      className="mb-3 inline-flex items-center gap-2 hover:opacity-85"
                    >
                      <div className="relative h-9 w-9 overflow-hidden rounded-full border-2 border-white/50">
                        {item.author.avatar_url ? (
                          <Image
                            src={item.author.avatar_url}
                            alt={item.author.nom}
                            fill
                            className="object-cover"
                            sizes="36px"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[var(--color-primary)] text-xs font-bold text-white">
                            {item.author.nom.charAt(0)}
                          </div>
                        )}
                      </div>
                      <span className="text-sm font-semibold text-white drop-shadow-md">
                        {item.author.nom}
                      </span>
                    </Link>
                  )}

                  <h2 className="mb-2 text-xl font-bold leading-tight text-white drop-shadow-lg md:text-2xl">
                    {item.title}
                  </h2>

                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="flex items-center gap-1 text-xs text-white/85">
                      <MapPin size={12} />
                      {item.ville}
                    </span>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                      style={{ backgroundColor: `${cat.color}B3` }}
                    >
                      {cat.label}
                    </span>
                  </div>

                  {item.music?.trackId && (
                    <div className="mb-2.5 inline-flex max-w-full items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white/95 backdrop-blur-md">
                      <Music2 size={12} className="shrink-0 text-[var(--color-primary)]" />
                      <span className="truncate">
                        {item.music.title} · {item.music.artist}
                      </span>
                    </div>
                  )}

                  <Link
                    href={`/${locale}/plans/${item.planId}`}
                    onClick={() => {
                      reelsTracker.track({
                        planId: item.planId,
                        type: "PLAN_CLICK",
                        sessionId: getOrCreateReelsSessionId(),
                        mediaIndex: activePhotoIdx,
                        source: item.source,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)] transition-all hover:gap-2.5"
                  >
                    {t("viewPlan")} →
                  </Link>
                </div>

                {index === reels.length - 1 && !hasMore && (
                  <div className="pointer-events-none absolute bottom-3 left-1/2 z-30 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-[11px] font-medium text-white/75 backdrop-blur-sm">
                    {locale === "en" ? "You're all caught up" : "Vous avez tout vu"}
                  </div>
                )}
              </div>

              {/* ── DESKTOP RIGHT ACTION RAIL : Plus grand et rapproché de la carte ── */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="hidden shrink-0 flex-col items-center justify-end justify-self-start gap-5 self-end pb-6 md:flex"
              >
                <button
                  type="button"
                  disabled={pendingActionByPlan[`like:${item.planId}`]}
                  aria-busy={pendingActionByPlan[`like:${item.planId}`] || undefined}
                  aria-pressed={state.boosted}
                  onClick={() => void handleLike(item)}
                  className="interactive flex flex-col items-center gap-1 text-white"
                  aria-label="J'aime"
                >
                  <Zap
                    size={30}
                    className={cn(
                      "transition-[transform,color] duration-150",
                      state.boosted
                        ? "scale-110 fill-[var(--color-primary)] text-[var(--color-primary)]"
                        : "text-white"
                    )}
                  />
                  <span className="text-xs font-semibold text-white">{state.boosts}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCommentsPlan(reelToCommentPlan(item))}
                  className="interactive flex flex-col items-center gap-1 text-white"
                  aria-label="Commentaires"
                >
                  <MessageCircle size={29} />
                  <span className="text-xs font-semibold text-white">
                    {item.counters.comments}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={pendingActionByPlan[`fav:${item.planId}`]}
                  aria-busy={pendingActionByPlan[`fav:${item.planId}`] || undefined}
                  aria-pressed={state.favorited}
                  onClick={() => void handleFavorite(item)}
                  className="interactive flex flex-col items-center gap-1 text-white"
                  aria-label="Sauvegarder"
                >
                  <Bookmark
                    size={29}
                    className={cn(
                      "transition-[transform,color] duration-150",
                      state.favorited
                        ? "scale-110 fill-[var(--color-primary)] text-[var(--color-primary)]"
                        : "text-white"
                    )}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => void handleShare(item)}
                  className="interactive flex flex-col items-center gap-1 text-white"
                  aria-label="Partager"
                >
                  <Share2 size={28} />
                  <span className="text-xs font-semibold text-white">{state.shares}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <audio ref={musicAudioRef} loop playsInline preload="auto" className="hidden" />
      <DiscoverCommentsSheet plan={commentsPlan} onClose={() => setCommentsPlan(null)} />
    </div>
  );
}
