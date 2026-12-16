"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, m } from "motion/react";
import {
  Search,
  Flame,
  Clock,
  Sparkles,
  Loader2,
  User as UserIcon,
  Clapperboard,
  Compass,
  Plus,
  Heart,
  MapPin,
} from "lucide-react";
import { CategoryStoriesBar } from "@/components/feed/CategoryStoriesBar";
import { InstagramPlanPost } from "@/components/plans/InstagramPlanPost";
import { DiscoverCommentsSheet } from "@/components/explore/DiscoverCommentsSheet";
import { useRecommendedFeed } from "@/hooks/useFeed";
import { useGlobalSearch } from "@/hooks/useSearch";
import { useDebounce } from "@/hooks/useDebounce";
import { EmptyStateCard } from "@/components/common/EmptyStateCard";
import { getApiErrorMessage } from "@/lib/api";
import { cn, getCloudinaryImageUrl, getCloudinaryVideoPoster } from "@/lib/utils";
import { FEED_PAGE_SIZE } from "@/lib/constants";
import { FEED_REFRESH_EVENT } from "@/lib/home-navigation";
import type { Plan } from "@/types";
import { dur, ease, spring, stagger, useMotionLevel, useMotionVisibility } from "@/lib/motion";

function FeedPostSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)]">
      <div className="flex items-center gap-3 px-4 py-3.5">
        <div className="h-10 w-10 animate-pulse rounded-full bg-[var(--color-bg-surface)]" />
        <div className="flex-1 space-y-1.5">
          <div className="h-3.5 w-32 animate-pulse rounded bg-[var(--color-bg-surface)]" />
          <div className="h-2.5 w-24 animate-pulse rounded bg-[var(--color-bg-surface)]" />
        </div>
      </div>
      <div className="aspect-[4/5] max-h-[540px] w-full animate-pulse bg-[var(--color-bg-surface)]" />
      <div className="space-y-2.5 p-4">
        <div className="h-4 w-3/4 animate-pulse rounded bg-[var(--color-bg-surface)]" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--color-bg-surface)]" />
      </div>
    </div>
  );
}

function PlansPageContent() {
  const t = useTranslations("feed");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [sortBy, setSortBy] = useState<"recent" | "popular">("recent");
  const [commentsPlan, setCommentsPlan] = useState<Plan | null>(null);
  const [animateFirstBatch, setAnimateFirstBatch] = useState(false);
  const [sortTransition, setSortTransition] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [refreshAnnouncement, setRefreshAnnouncement] = useState("");
  const sortTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const motionLevel = useMotionLevel();
  const { ref: reelsCardRef, isVisible: isReelsCardVisible } =
    useMotionVisibility<HTMLSpanElement>();

  useEffect(() => {
    const key = "planoka:plans:initial-motion-played";
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
    let stopTimer: number | null = null;
    const startTimer = window.setTimeout(() => {
      setAnimateFirstBatch(true);
      stopTimer = window.setTimeout(() => setAnimateFirstBatch(false), 1200);
    }, 0);
    return () => {
      window.clearTimeout(startTimer);
      if (stopTimer) window.clearTimeout(stopTimer);
    };
  }, []);

  const {
    plans,
    isLoading,
    isFetchingNextPage,
    isError,
    error,
    hasNextPage,
    fetchNextPage,
    refetch,
    refreshFeed,
  } = useRecommendedFeed(FEED_PAGE_SIZE);
  const debouncedQuery = useDebounce(searchQuery.trim(), 350);
  const isSearching = debouncedQuery.length >= 2;
  const { data: searchResults, isFetching: isSearchingApi } = useGlobalSearch(searchQuery);

  const filteredAndSortedPlans = useMemo(() => {
    const hasRemoteSearch = isSearching && searchResults !== undefined;
    let result = hasRemoteSearch ? [...searchResults.plans] : [...plans];

    if (selectedCategory) {
      result = result.filter(
        (p) =>
          p.categorie_id === selectedCategory ||
          p.category?.id === selectedCategory ||
          p.categories?.some((c) => c.id === selectedCategory)
      );
    }

    if (searchQuery.trim() && !hasRemoteSearch) {
      const query = searchQuery.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.titre.toLowerCase().includes(query) ||
          p.ville.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query)
      );
    }

    if (sortBy === "popular") {
      result.sort((a, b) => b.boosts_count - a.boosts_count);
    }

    return result;
  }, [plans, isSearching, searchResults, selectedCategory, searchQuery, sortBy]);

  const topTrendingPlans = useMemo(() => {
    return [...plans]
      .sort((a, b) => b.boosts_count - a.boosts_count)
      .slice(0, 4);
  }, [plans]);

  const visiblePlans = filteredAndSortedPlans;

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
  };

  const handleCategoryChange = (category: string | null) => {
    setSelectedCategory(category);
  };

  const handleSortChange = (sort: "recent" | "popular") => {
    if (sort === sortBy) return;
    setSortTransition(true);
    if (sortTimerRef.current) clearTimeout(sortTimerRef.current);
    sortTimerRef.current = setTimeout(() => setSortTransition(false), 180);
    setSortBy(sort);
  };

  const refreshWithFeedback = useCallback(async () => {
    setIsPullRefreshing(true);
    setRefreshAnnouncement("");
    try {
      const refreshed = await refreshFeed();
      setRefreshAnnouncement(t(refreshed ? "refreshed" : "refreshFailed"));
    } catch (error) {
      console.error("Feed refresh failed", error);
      setRefreshAnnouncement(t("refreshFailed"));
    } finally {
      setIsPullRefreshing(false);
      setPullDistance(0);
    }
  }, [refreshFeed, t]);

  useEffect(() => {
    const handleRefreshRequest = () => {
      if (window.scrollY <= 0) void refreshWithFeedback();
      else {
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
      }
    };
    window.addEventListener(FEED_REFRESH_EVENT, handleRefreshRequest);
    return () => window.removeEventListener(FEED_REFRESH_EVENT, handleRefreshRequest);
  }, [refreshWithFeedback]);

  useEffect(() => {
    const root = document.documentElement;
    const previousValue = root.style.overscrollBehaviorY;
    root.style.overscrollBehaviorY = "contain";
    return () => {
      root.style.overscrollBehaviorY = previousValue;
    };
  }, []);

  const handlePullTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (
      isPullRefreshing ||
      commentsPlan ||
      document.querySelector("[role='dialog'],[data-radix-dialog-content]") ||
      window.scrollY > 0
    ) {
      touchStartRef.current = null;
      return;
    }
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest(
        "input,textarea,select,button,a,[role='dialog'],[data-radix-dialog-content],[data-pull-refresh-ignore]"
      )
    ) {
      touchStartRef.current = null;
      return;
    }
    const touch = event.touches[0];
    touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };

  const handlePullTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const touch = event.touches[0];
    if (!start || !touch || window.scrollY > 0) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (deltaY <= 0 || Math.abs(deltaX) > Math.abs(deltaY)) {
      setPullDistance(0);
      return;
    }
    if (deltaY < 8) return;
    if (event.cancelable) event.preventDefault();
    setPullDistance(Math.min(96, deltaY * 0.55));
  };

  const handlePullTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const touch = event.changedTouches[0];
    const deltaY = start && touch ? touch.clientY - start.y : 0;
    const deltaX = start && touch ? touch.clientX - start.x : 0;
    const shouldRefresh = Boolean(start && touch) && deltaY > 64 && Math.abs(deltaX) < deltaY;
    touchStartRef.current = null;
    setPullDistance(0);
    if (shouldRefresh && !isPullRefreshing) void refreshWithFeedback();
  };

  const handlePullTouchCancel = () => {
    touchStartRef.current = null;
    setPullDistance(0);
  };

  useEffect(() => () => {
    if (sortTimerRef.current) clearTimeout(sortTimerRef.current);
  }, []);

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || !hasNextPage || isFetchingNextPage || isSearching) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          fetchNextPage();
        }
      },
      { rootMargin: "800px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isSearching]);

  return (
    <div
      className="min-h-screen overscroll-y-contain bg-[var(--color-bg-page)] pt-4 pb-10 sm:pt-6"
      onTouchStart={handlePullTouchStart}
      onTouchMove={handlePullTouchMove}
      onTouchEnd={handlePullTouchEnd}
      onTouchCancel={handlePullTouchCancel}
      aria-busy={isPullRefreshing}
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {refreshAnnouncement}
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 z-[60] flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-bg-card)] shadow-lg transition-opacity motion-reduce:transition-none"
        style={{
          top: "calc(env(safe-area-inset-top) + 3.5rem)",
          opacity: pullDistance > 0 || isPullRefreshing ? 1 : 0,
          transform: `translate(-50%, ${isPullRefreshing ? 12 : pullDistance}px)`,
        }}
      >
        <Loader2
          className={cn(
            "h-5 w-5 text-[var(--color-primary)]",
            isPullRefreshing && motionLevel !== "off" && "animate-spin"
          )}
        />
      </div>
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-3 sm:px-6 lg:grid-cols-[minmax(0,600px)_320px] lg:justify-center lg:px-8">
        {/* ═══ MAIN INSTAGRAM-STYLE FEED COLUMN ═══ */}
        <div className="min-w-0">
          {/* Stories / Categories Bar */}
          <div
            data-pull-refresh-ignore
            className="mb-4 rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] px-3 py-3 shadow-xs"
          >
            <CategoryStoriesBar selected={selectedCategory} onSelect={handleCategoryChange} />
          </div>

          {/* Search + Sort Bar (sticky under fixed Navbar) */}
          <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 mb-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)]/95 p-2.5 shadow-sm backdrop-blur-md">
            <div className="flex items-center gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-xl bg-[var(--color-bg-surface)] px-3 py-2 transition-all focus-within:ring-1 focus-within:ring-[var(--color-primary)]">
                <Search className="h-4 w-4 shrink-0 text-[var(--color-text-tertiary)]" />
                <input
                  type="text"
                  placeholder={locale === "en" ? "Search plans, city..." : "Rechercher un plan, une ville..."}
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="w-full bg-transparent text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]"
                />
                {isSearchingApi && (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--color-primary)]" />
                )}
              </div>

              <div className="flex shrink-0 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)]">
                <button
                  type="button"
                  onClick={() => handleSortChange("recent")}
                  aria-pressed={sortBy === "recent"}
                  className={cn(
                    "relative flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-all active:scale-95",
                    sortBy === "recent"
                      ? "text-white"
                      : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-card)]"
                  )}
                >
                  {sortBy === "recent" && (
                    <m.span
                      layoutId={motionLevel === "off" ? undefined : "feed-sort-indicator"}
                      className="absolute inset-0 rounded-xl bg-[var(--color-primary)]"
                      transition={spring.soft}
                    />
                  )}
                  <Clock className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10 hidden sm:inline">{locale === "en" ? "Recent" : "Récents"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSortChange("popular")}
                  aria-pressed={sortBy === "popular"}
                  className={cn(
                    "relative flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-all active:scale-95",
                    sortBy === "popular"
                      ? "text-white"
                      : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-card)]"
                  )}
                >
                  {sortBy === "popular" && (
                    <m.span
                      layoutId={motionLevel === "off" ? undefined : "feed-sort-indicator"}
                      className="absolute inset-0 rounded-xl bg-[var(--color-primary)]"
                      transition={spring.soft}
                    />
                  )}
                  <Flame className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10 hidden sm:inline">{locale === "en" ? "Popular" : "Populaires"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Matching creators from /api/search */}
          {isSearching && searchResults && searchResults.users.length > 0 && (
            <div className="mb-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-3">
              <p className="mb-2 text-[11px] font-bold tracking-wider text-[var(--color-text-tertiary)] uppercase">
                {locale === "en" ? "Creators" : "Créateurs"} ({searchResults.users.length})
              </p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {searchResults.users.map((u) => (
                  <Link
                    key={u.id}
                    href={`/${locale}/users/${u.id}`}
                    className="flex shrink-0 items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)]"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                    <span>{u.nom}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Feed Stream */}
          {isLoading && plans.length === 0 ? (
            <div className="space-y-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <FeedPostSkeleton key={i} />
              ))}
            </div>
          ) : isError && !isSearching && plans.length === 0 ? (
            <EmptyStateCard
              title={locale === "en" ? "Unable to load plans" : "Impossible de charger les plans"}
              description={getApiErrorMessage(
                error,
                locale === "en"
                  ? "Please check your connection and try again."
                  : "Vérifiez votre connexion et réessayez."
              )}
              imageSrc="/images/mascot-offline.png"
              imageAlt="Mascotte Planoka"
              actionLabel={locale === "en" ? "Retry" : "Réessayer"}
              onAction={() => refetch()}
            />
          ) : visiblePlans.length > 0 ? (
            <>
              <m.div
                animate={{ opacity: sortTransition ? 0.72 : 1 }}
                transition={{ duration: motionLevel === "off" ? dur.micro : dur.base }}
                className="space-y-6"
              >
                <AnimatePresence initial={false} mode="sync">
                  {visiblePlans.map((plan, idx) => (
                    <m.div
                      key={plan.id}
                      layout={motionLevel !== "off"}
                      initial={
                        animateFirstBatch && motionLevel !== "off"
                          ? { opacity: 0, y: 16 }
                          : false
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={motionLevel === "off" ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{
                        duration: motionLevel === "off" ? dur.micro : dur.base,
                        ease: ease.standard,
                        delay: animateFirstBatch ? Math.min(idx * stagger, 0.28) : 0,
                      }}
                    >
                      <InstagramPlanPost
                        plan={plan}
                        priority={idx === 0}
                        onOpenComments={setCommentsPlan}
                      />
                    </m.div>
                  ))}
                </AnimatePresence>
              </m.div>
              <div ref={loadMoreRef} className="h-4" aria-hidden="true" />
            </>
          ) : (
            <EmptyStateCard
              title={t("empty")}
              description={searchQuery ? t("emptyHelpSearch") : t("emptyHelpExplore")}
              imageSrc="/images/mascot-introuvable.png"
              imageAlt="Mascotte introuvable"
              actionLabel={searchQuery ? t("reset") : t("emptyAction")}
              onAction={() => {
                setSearchQuery("");
                setSelectedCategory(null);
              }}
            />
          )}
        </div>

        {/* ═══ PLANOKA SIDEBAR (Desktop) ═══ */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-5">
            {/* Reels / Discover Card */}
            <Link
              href={`/${locale}/search/discover`}
              className="group relative block overflow-hidden rounded-3xl bg-gradient-to-br from-neutral-950 via-neutral-900 to-[#E8610A] p-5 text-white shadow-lg transition-transform hover:scale-[1.01] active:scale-[0.99]"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-md">
                <m.span
                  ref={reelsCardRef}
                  animate={motionLevel === "full" && isReelsCardVisible ? { scale: [1, 1.08, 1] } : undefined}
                  transition={{ duration: 2.8, repeat: Infinity, ease: ease.inOut }}
                >
                  <Clapperboard className="h-5 w-5 text-white" />
                </m.span>
              </div>
              <h2 className="text-base font-bold">
                {locale === "en" ? "Planoka Reels" : "Découvrir en Reels"}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-white/80">
                {locale === "en"
                  ? "Swipe full-screen through the best local spots around you."
                  : "Faites défiler les meilleurs bons plans en plein écran façon Reels."}
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-neutral-950 transition-transform group-hover:translate-x-0.5">
                {locale === "en" ? "Open feed" : "Lancer le flux"} →
              </span>
            </Link>

            {/* Top Trending Plans */}
            {topTrendingPlans.length > 0 && (
              <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--color-text-primary)]">
                    <Sparkles className="h-4 w-4 text-[var(--color-primary)]" />
                    {locale === "en" ? "Trending spots" : "Pépites du moment"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleSortChange("popular")}
                    className="cursor-pointer text-xs font-semibold text-[var(--color-primary)] hover:underline"
                  >
                    {locale === "en" ? "See all" : "Tout voir"}
                  </button>
                </div>

                <div className="space-y-3">
                  {topTrendingPlans.map((item) => {
                    const thumb =
                      getCloudinaryImageUrl(item.image_url, 160, "fill") ??
                      getCloudinaryVideoPoster(item.video_url);
                    return (
                      <Link
                        key={item.id}
                        href={`/${locale}/plans/${item.id}`}
                        className="group flex items-center gap-3 rounded-2xl p-1.5 transition-colors hover:bg-[var(--color-bg-surface)]"
                      >
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[var(--color-bg-surface)]">
                          {thumb ? (
                            <Image
                              src={thumb}
                              alt={item.titre}
                              fill
                              className="object-cover transition-transform group-hover:scale-105"
                              sizes="48px"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[var(--color-primary)]">
                              P
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[var(--color-text-primary)] group-hover:text-[var(--color-primary)]">
                            {item.titre}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[var(--color-text-tertiary)]">
                            <span className="inline-flex items-center gap-0.5 truncate">
                              <MapPin className="h-2.5 w-2.5 text-[var(--color-primary)]" />
                              {item.ville}
                            </span>
                            <span className="inline-flex items-center gap-0.5 shrink-0">
                              <Heart className="h-2.5 w-2.5 fill-red-500 text-red-500" />
                              {item.boosts_count}
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Planoka Actions */}
            <div className="flex flex-col gap-2.5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4 shadow-xs">
              <Link
                href={`/${locale}/plans/new`}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:brightness-95 active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" />
                {locale === "en" ? "Share a good plan" : "Partager un bon plan"}
              </Link>
              <Link
                href={`/${locale}/search`}
                className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)]"
              >
                <Compass className="h-4 w-4 text-[var(--color-primary)]" />
                {locale === "en" ? "Explore interactive map" : "Explorer sur la carte"}
              </Link>
            </div>
          </div>
        </aside>
      </div>

      {/* Quick Instagram-style Comments Sheet right from the Feed */}
      <DiscoverCommentsSheet plan={commentsPlan} onClose={() => setCommentsPlan(null)} />
    </div>
  );
}

export default function PlansPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-3 pt-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[600px] space-y-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <FeedPostSkeleton key={i} />
            ))}
          </div>
        </div>
      }
    >
      <PlansPageContent />
    </Suspense>
  );
}
