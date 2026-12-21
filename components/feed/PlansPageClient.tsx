"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { m } from "motion/react";
import { ArrowUp, Loader2, MapPin, Play, RefreshCw, WifiOff, Zap } from "lucide-react";
import { CategoryStoriesBar } from "@/components/feed/CategoryStoriesBar";
import { InstagramPlanPost } from "@/components/plans/InstagramPlanPost";
import { DiscoverCommentsSheet } from "@/components/explore/DiscoverCommentsSheet";
import { useRecommendedFeed } from "@/hooks/useFeed";
import { FeedPostSkeleton } from "@/components/feed/FeedSkeletons";
import { EmptyStateCard } from "@/components/common/EmptyStateCard";
import { feedApi, getApiErrorMessage, IS_MOCK_MODE } from "@/lib/api";
import { extractPaginatedPlans } from "@/lib/api-adapters";
import { cn, getCloudinaryImageUrl, getCloudinaryVideoPoster } from "@/lib/utils";
import { FEED_PAGE_SIZE } from "@/lib/constants";
import { FEED_REFRESH_EVENT } from "@/lib/home-navigation";
import { useCategories } from "@/hooks/useCategories";
import { resolvePlanCategoryMeta } from "@/lib/category-meta";
import { useStore } from "@/store/useStore";
import type { Plan } from "@/types";
import { dur, ease, spring, stagger, useMotionLevel } from "@/lib/motion";

function PlansPageContent() {
  const t = useTranslations("feed");
  const locale = useLocale();
  const searchParams = useSearchParams();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"recent" | "popular">(() =>
    searchParams.get("sort") === "popular" ? "popular" : "recent"
  );
  const [commentsPlan, setCommentsPlan] = useState<Plan | null>(null);
  const [animateFirstBatch, setAnimateFirstBatch] = useState(false);
  const [sortTransition, setSortTransition] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [refreshAnnouncement, setRefreshAnnouncement] = useState("");
  const [isScrolledDown, setIsScrolledDown] = useState(false);
  const [hasNewPlans, setHasNewPlans] = useState(false);
  const [scrollMargin, setScrollMargin] = useState(0);
  const sortTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const feedListRef = useRef<HTMLDivElement>(null);
  const lastFetchTriggerRef = useRef<number>(0);
  const prevCountRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const motionLevel = useMotionLevel();
  const currentUser = useStore((state) => state.currentUser);
  const { data: categories = [] } = useCategories();
  const [isOffline, setIsOffline] = useState(false);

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

  const filteredAndSortedPlans = useMemo(() => {
    let result = [...plans];

    if (selectedCategory) {
      result = result.filter(
        (p) =>
          p.categorie_id === selectedCategory ||
          p.category_ids?.includes(selectedCategory) ||
          p.category?.id === selectedCategory ||
          p.categories?.some((c) => c.id === selectedCategory)
      );
    }

    if (sortBy === "popular") {
      result.sort((a, b) => b.boosts_count - a.boosts_count);
    }

    return result;
  }, [plans, selectedCategory, sortBy]);

  const topTrendingPlans = useMemo(() => {
    return [...plans]
      .sort((a, b) => b.boosts_count - a.boosts_count)
      .slice(0, 5);
  }, [plans]);

  const visiblePlans = filteredAndSortedPlans;

  // Virtualizer with scroll restoration for long feeds (CLS < 0.1)
  const virtualizer = useWindowVirtualizer({
    count: visiblePlans.length,
    estimateSize: () => 680,
    overscan: 3,
    scrollMargin,
  });

  useEffect(() => {
    const updateMargin = () => {
      if (feedListRef.current) {
        setScrollMargin(feedListRef.current.offsetTop);
      }
    };
    updateMargin();
    window.addEventListener("resize", updateMargin, { passive: true });
    return () => window.removeEventListener("resize", updateMargin);
  }, [visiblePlans.length, selectedCategory, sortBy]);

  useEffect(() => {
    const scrollKey = "planoka:feed:scrollY";
    const saved = window.sessionStorage.getItem(scrollKey);
    if (saved) {
      const y = Number(saved);
      if (Number.isFinite(y) && y > 0) {
        requestAnimationFrame(() => window.scrollTo(0, y));
      }
      window.sessionStorage.removeItem(scrollKey);
    }
    const handleScroll = () => {
      const scrolled = window.scrollY > 600;
      setIsScrolledDown(scrolled);
      if (!scrolled) setHasNewPlans(false);
      window.sessionStorage.setItem(scrollKey, String(Math.round(window.scrollY)));
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (IS_MOCK_MODE || !isScrolledDown || plans.length === 0) return;

    let cancelled = false;
    const checkForFreshPlans = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await feedApi.getTop({ limit: 1 });
        const latest = extractPaginatedPlans(res.data).items[0];
        if (!latest || cancelled) return;
        const alreadyLoaded = plans.some((p) => p.id === latest.id);
        const latestTime = new Date(latest.created_at).getTime();
        const newestLoadedTime = Math.max(
          ...plans.slice(0, 6).map((p) => new Date(p.created_at).getTime())
        );
        if (!alreadyLoaded && Number.isFinite(latestTime) && latestTime > newestLoadedTime) {
          setHasNewPlans(true);
        }
      } catch {
        // Silent background check
      }
    };

    const timer = window.setInterval(() => void checkForFreshPlans(), 60_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void checkForFreshPlans();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isScrolledDown, plans]);

  useEffect(() => {
    if (visiblePlans.length > prevCountRef.current && prevCountRef.current > 0) {
      setRefreshAnnouncement(t("loadedCount", { count: visiblePlans.length }));
    }
    prevCountRef.current = visiblePlans.length;
  }, [visiblePlans.length, t]);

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

  useEffect(() => {
    const updateOfflineState = () => setIsOffline(!navigator.onLine);
    updateOfflineState();
    window.addEventListener("online", updateOfflineState);
    window.addEventListener("offline", updateOfflineState);
    return () => {
      window.removeEventListener("online", updateOfflineState);
      window.removeEventListener("offline", updateOfflineState);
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
    if (!node || !hasNextPage || isFetchingNextPage || isError) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        const now = Date.now();
        if (now - lastFetchTriggerRef.current < 350) return;
        lastFetchTriggerRef.current = now;
        void fetchNextPage();
      },
      { rootMargin: "800px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isError, visiblePlans.length]);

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
          top: "calc(env(safe-area-inset-top) + var(--layout-topbar-height) + 0.5rem)",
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
      <div className="mx-auto grid w-full max-w-[var(--layout-feed-width)] grid-cols-1 gap-10 px-0 min-[1160px]:max-w-[838px] min-[1160px]:grid-cols-[minmax(0,var(--layout-feed-width))_var(--layout-right-rail-width)] min-[1160px]:justify-center">
        {/* ═══ MAIN INSTAGRAM-STYLE FEED COLUMN ═══ */}
        <div className="mx-auto min-w-0 w-full max-w-[var(--layout-feed-width)]">
          {/* Stories / Categories Bar */}
          <div data-pull-refresh-ignore className="mb-3 px-3 sm:px-0">
            <CategoryStoriesBar selected={selectedCategory} onSelect={handleCategoryChange} />
          </div>

          <div className="mb-3 flex justify-center border-b border-[var(--color-border)] px-3 sm:px-0">
            {(["recent", "popular"] as const).map((sort) => (
              <button
                key={sort}
                type="button"
                onClick={() => handleSortChange(sort)}
                aria-pressed={sortBy === sort}
                className={cn(
                  "relative min-h-11 px-6 text-sm text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]",
                  sortBy === sort && "font-semibold text-[var(--color-text-primary)]",
                )}
              >
                {t(sort === "recent" ? "tabs.recent" : "tabs.popular")}
                {sortBy === sort && (
                  <m.span
                    layoutId={motionLevel === "off" ? undefined : "feed-sort-indicator"}
                    className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--color-primary)]"
                    transition={spring.soft}
                  />
                )}
              </button>
            ))}
          </div>

          {/* Feed Stream */}
          {isLoading && plans.length === 0 ? (
            <div className="space-y-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <FeedPostSkeleton key={i} />
              ))}
            </div>
          ) : isError && plans.length === 0 ? (
            <EmptyStateCard
              title={isOffline ? t("offlineTitle") : t("loadErrorTitle")}
              description={getApiErrorMessage(
                error,
                isOffline ? t("offlineDescription") : t("loadErrorDescription")
              )}
              imageSrc={isOffline ? "/images/mascot-offline.png" : "/images/mascot-introuvable.png"}
              imageAlt={isOffline ? t("offlineTitle") : t("loadErrorTitle")}
              actionLabel={t("retry")}
              onAction={() => refetch()}
            />
          ) : visiblePlans.length > 0 ? (
            <>
              {isOffline && (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-2.5 text-xs font-medium text-[var(--color-text-secondary)]">
                  <WifiOff className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                  <span>{t("offlineCachedBanner")}</span>
                </div>
              )}

              {hasNewPlans && isScrolledDown && (
                <div className="sticky top-[calc(var(--layout-topbar-height)+0.75rem)] z-30 mb-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setHasNewPlans(false);
                      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                      window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
                      void refreshWithFeedback();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary)] px-4 py-1.5 text-xs font-semibold text-white shadow-md transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                    {t("newPlansPill")}
                  </button>
                </div>
              )}

              <div
                ref={feedListRef}
                role="feed"
                aria-busy={isLoading || isFetchingNextPage}
                style={{
                  height: `${virtualizer.getTotalSize()}px`,
                  width: "100%",
                  position: "relative",
                  opacity: sortTransition ? 0.72 : 1,
                }}
              >
                {virtualizer.getVirtualItems().map((virtualRow) => {
                  const plan = visiblePlans[virtualRow.index];
                  if (!plan) return null;
                  return (
                    <div
                      key={plan.id}
                      data-index={virtualRow.index}
                      ref={virtualizer.measureElement}
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        transform: `translateY(${virtualRow.start - virtualizer.options.scrollMargin}px)`,
                      }}
                      className="pb-6"
                    >
                      <InstagramPlanPost
                        plan={plan}
                        priority={virtualRow.index === 0}
                        onOpenComments={setCommentsPlan}
                      />
                    </div>
                  );
                })}
              </div>

              <div ref={loadMoreRef} className="flex min-h-14 flex-col items-center justify-center gap-2 py-4">
                {isFetchingNextPage ? (
                  <div className="w-full space-y-4">
                    <FeedPostSkeleton />
                  </div>
                ) : isError ? (
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] px-4 py-3 text-xs text-[var(--color-text-secondary)]">
                    <span>{t("retryLoadMore")}</span>
                    <button
                      type="button"
                      onClick={() => void fetchNextPage()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary)] px-3 py-1.5 font-semibold text-white hover:opacity-90"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {t("retry")}
                    </button>
                  </div>
                ) : hasNextPage ? (
                  <button
                    type="button"
                    onClick={() => void fetchNextPage()}
                    className="rounded-full bg-[var(--color-bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-border)]/60"
                  >
                    {t("loadMore")}
                  </button>
                ) : (
                  <div className="flex flex-col items-center gap-2 py-6 text-center">
                    <Image
                      src="/images/mascot-introuvable.png"
                      alt="Planoka"
                      width={56}
                      height={56}
                      className="opacity-85"
                    />
                    <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                      {t("allSeen")}
                    </p>
                    <p className="text-xs text-[var(--color-text-tertiary)]">
                      {t("allSeenSubtitle")}
                    </p>
                  </div>
                )}
              </div>
            </>
          ) : (
            <EmptyStateCard
              title={t("empty")}
              description={t("emptyHelpExplore")}
              imageSrc="/images/mascot-introuvable.png"
              imageAlt="Mascotte introuvable"
              actionLabel={selectedCategory ? t("reset") : t("emptyAction")}
              onAction={() => setSelectedCategory(null)}
            />
          )}
        </div>

        <aside className="hidden min-[1160px]:block">
          <div className="sticky top-[calc(var(--layout-topbar-height)+1rem)] space-y-7">
            <div className="flex items-center gap-3">
              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-[var(--color-primary-light)]">
                {currentUser?.avatar_url ? (
                  <Image
                    src={getCloudinaryImageUrl(currentUser.avatar_url, 96, "fill") ?? currentUser.avatar_url}
                    alt=""
                    fill
                    sizes="44px"
                    className="object-cover"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-sm font-bold text-[var(--color-primary)]">
                    {currentUser?.nom?.charAt(0).toUpperCase() ?? "P"}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
                  {currentUser?.nom ?? t("rail.accountName")}
                </p>
                <p className="truncate text-xs text-[var(--color-text-tertiary)]">
                  {currentUser?.email ?? t("rail.accountSubtitle")}
                </p>
              </div>
              <Link
                href={currentUser ? `/${locale}/profile` : `/${locale}/sign-in`}
                className="text-xs font-semibold text-[var(--color-primary)] hover:underline"
              >
                {currentUser ? t("rail.profile") : t("rail.signIn")}
              </Link>
            </div>

            {(isLoading || topTrendingPlans.length > 0) && (
              <section aria-labelledby="trending-heading">
                <div className="mb-3 flex items-center justify-between">
                  <h2
                    id="trending-heading"
                    className="text-sm font-semibold text-[var(--color-text-secondary)]"
                  >
                    {t("rail.trending")}
                  </h2>
                  <Link
                    href={`/${locale}/plans?sort=popular`}
                    className="text-xs font-semibold text-[var(--color-primary)] hover:underline"
                  >
                    {t("rail.seeAll")}
                  </Link>
                </div>

                {isLoading && topTrendingPlans.length === 0 ? (
                  <div className="space-y-3" aria-label={t("rail.loading")} role="status">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="flex items-center gap-3">
                        <div className="h-14 w-14 animate-pulse rounded-lg bg-[var(--color-bg-surface)]" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3 w-4/5 animate-pulse rounded bg-[var(--color-bg-surface)]" />
                          <div className="h-3 w-2/3 animate-pulse rounded bg-[var(--color-bg-surface)]" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <ol className="space-y-1">
                    {topTrendingPlans.map((item, index) => {
                      const thumbnail =
                        getCloudinaryImageUrl(item.image_url, 160, "fill") ??
                        getCloudinaryVideoPoster(item.video_url);
                      const category = resolvePlanCategoryMeta(item, categories, locale);
                      return (
                        <li key={item.id}>
                          <Link
                            href={`/${locale}/plans/${item.id}`}
                            className="group flex min-h-16 items-center gap-2 rounded-lg p-1 transition-colors hover:bg-[var(--color-bg-surface)]"
                          >
                            <span
                              className={cn(
                                "w-5 shrink-0 text-center text-xs font-semibold",
                                index === 0 ? "text-[var(--color-primary)]" : "text-[var(--color-text-tertiary)]",
                              )}
                            >
                              {index + 1}
                            </span>
                            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[var(--color-bg-surface)]">
                              {thumbnail ? (
                                <Image
                                  src={thumbnail}
                                  alt=""
                                  fill
                                  sizes="56px"
                                  className="object-cover"
                                />
                              ) : (
                                <span className="flex h-full items-center justify-center bg-gradient-to-br from-[var(--color-primary-light)] to-[var(--color-bg-surface)] text-lg font-bold text-[var(--color-primary)]">
                                  {item.titre.charAt(0).toUpperCase()}
                                </span>
                              )}
                              {item.video_url && (
                                <span className="absolute inset-0 flex items-center justify-center bg-black/20 text-white">
                                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="line-clamp-2 text-xs font-semibold text-[var(--color-text-primary)] group-hover:text-[var(--color-primary)]">
                                {item.titre}
                              </p>
                              <div className="mt-1 flex min-w-0 items-center gap-2 text-[var(--text-meta)] text-[var(--color-text-tertiary)]">
                                <span className="flex min-w-0 items-center gap-1 truncate">
                                  <MapPin className="h-3 w-3 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                                  {item.ville}
                                </span>
                                <span className="truncate">{category.label}</span>
                                <span className="flex shrink-0 items-center gap-1 text-[var(--color-text-secondary)]">
                                  <Zap className="h-3 w-3 text-[var(--color-primary)]" aria-hidden="true" />
                                  {item.boosts_count}
                                </span>
                              </div>
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            )}

            <footer className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-[var(--color-text-tertiary)]">
              <Link href={`/${locale}/privacy`} className="hover:underline">
                {t("rail.privacy")}
              </Link>
              <span aria-hidden="true">·</span>
              <Link href={`/${locale}/terms`} className="hover:underline">
                {t("rail.terms")}
              </Link>
              <span className="w-full">{t("rail.copyright")}</span>
            </footer>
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
        <div className="mx-auto w-full max-w-[var(--layout-feed-width)] pt-3">
          <div className="space-y-6">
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
