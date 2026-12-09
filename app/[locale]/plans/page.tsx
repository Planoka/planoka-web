"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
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
  Video,
  Camera,
} from "lucide-react";
import { CategoryStoriesBar } from "@/components/feed/CategoryStoriesBar";
import { InstagramPlanPost } from "@/components/plans/InstagramPlanPost";
import { DiscoverCommentsSheet } from "@/components/explore/DiscoverCommentsSheet";
import { usePlans } from "@/hooks/usePlans";
import { useGlobalSearch } from "@/hooks/useSearch";
import { useDebounce } from "@/hooks/useDebounce";
import { EmptyStateCard } from "@/components/common/EmptyStateCard";
import { cn, getCloudinaryImageUrl, getCloudinaryVideoPoster } from "@/lib/utils";
import { FEED_PAGE_SIZE } from "@/lib/constants";
import type { Plan } from "@/types";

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
  const [mediaFilter, setMediaFilter] = useState<"all" | "video" | "photo">("all");
  const [visibleCount, setVisibleCount] = useState(FEED_PAGE_SIZE);
  const [commentsPlan, setCommentsPlan] = useState<Plan | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const categoryId = selectedCategory;

  const { data: plans = [], isLoading, isError, refetch } = usePlans(categoryId);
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

    if (mediaFilter === "video") {
      result = result.filter((p) => Boolean(p.video_url));
    } else if (mediaFilter === "photo") {
      result = result.filter((p) => !p.video_url && Boolean(p.image_url || (p.images && p.images.length > 0)));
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

    if (sortBy === "recent") {
      result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    } else {
      result.sort((a, b) => b.boosts_count - a.boosts_count);
    }

    return result;
  }, [plans, isSearching, searchResults, selectedCategory, mediaFilter, searchQuery, sortBy]);

  const topTrendingPlans = useMemo(() => {
    return [...plans]
      .sort((a, b) => b.boosts_count - a.boosts_count)
      .slice(0, 4);
  }, [plans]);

  const visiblePlans = filteredAndSortedPlans.slice(0, visibleCount);
  const hasMore = visibleCount < filteredAndSortedPlans.length;

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setVisibleCount(FEED_PAGE_SIZE);
  };

  const handleCategoryChange = (category: string | null) => {
    setSelectedCategory(category);
    setVisibleCount(FEED_PAGE_SIZE);
  };

  const handleSortChange = (sort: "recent" | "popular") => {
    setSortBy(sort);
    setVisibleCount(FEED_PAGE_SIZE);
  };

  const handleMediaFilterChange = (filter: "all" | "video" | "photo") => {
    setMediaFilter(filter);
    setVisibleCount(FEED_PAGE_SIZE);
  };

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || !hasMore) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisibleCount((count) => count + FEED_PAGE_SIZE);
        }
      },
      { rootMargin: "350px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore]);

  return (
    <div className="min-h-screen bg-[var(--color-bg-page)] pt-4 pb-10 sm:pt-6">
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-3 sm:px-6 lg:grid-cols-[minmax(0,600px)_320px] lg:justify-center lg:px-8">
        {/* ═══ MAIN INSTAGRAM-STYLE FEED COLUMN ═══ */}
        <div className="min-w-0">
          {/* Stories / Categories Bar */}
          <div className="mb-4 rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] px-3 py-3 shadow-xs">
            <CategoryStoriesBar selected={selectedCategory} onSelect={handleCategoryChange} />
          </div>

          {/* Sticky Search + Sort + Format Bar */}
          <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 -mx-3 mb-5 border-b border-[var(--color-border)]/60 bg-[var(--color-bg-page)]/95 px-3 py-2.5 backdrop-blur-md sm:mx-0 sm:rounded-2xl sm:border sm:px-3">
            <div className="flex items-center gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] px-3 py-2 transition-all focus-within:border-[var(--color-primary)]">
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

              <div className="flex shrink-0 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)]">
                <button
                  type="button"
                  onClick={() => handleSortChange("recent")}
                  className={cn(
                    "flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-all active:scale-95",
                    sortBy === "recent"
                      ? "bg-[var(--color-primary)] text-white"
                      : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)]"
                  )}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{locale === "en" ? "Recent" : "Récents"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSortChange("popular")}
                  className={cn(
                    "flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-all active:scale-95",
                    sortBy === "popular"
                      ? "bg-[var(--color-primary)] text-white"
                      : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)]"
                  )}
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{locale === "en" ? "Popular" : "Populaires"}</span>
                </button>
              </div>
            </div>

            {/* Planoka signature sub-row: format pills + count */}
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleMediaFilterChange("all")}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-all active:scale-95",
                    mediaFilter === "all"
                      ? "bg-[var(--color-text-primary)] text-[var(--color-bg-card)]"
                      : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  )}
                >
                  {locale === "en" ? "All" : "Tout"}
                </button>
                <button
                  type="button"
                  onClick={() => handleMediaFilterChange("video")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-all active:scale-95",
                    mediaFilter === "video"
                      ? "bg-[var(--color-text-primary)] text-[var(--color-bg-card)]"
                      : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  )}
                >
                  <Video className="h-3 w-3" />
                  {locale === "en" ? "Videos" : "Vidéos"}
                </button>
                <button
                  type="button"
                  onClick={() => handleMediaFilterChange("photo")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-all active:scale-95",
                    mediaFilter === "photo"
                      ? "bg-[var(--color-text-primary)] text-[var(--color-bg-card)]"
                      : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  )}
                >
                  <Camera className="h-3 w-3" />
                  Photos
                </button>
              </div>

              <span className="text-xs font-medium text-[var(--color-text-tertiary)]">
                {filteredAndSortedPlans.length} plan{filteredAndSortedPlans.length !== 1 ? "s" : ""}
              </span>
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
              description={
                locale === "en"
                  ? "Please check your connection and try again."
                  : "Vérifiez votre connexion et réessayez."
              }
              imageSrc="/images/mascot-offline.png"
              imageAlt="Mascotte Planoka"
              actionLabel={locale === "en" ? "Retry" : "Réessayer"}
              onAction={() => refetch()}
            />
          ) : visiblePlans.length > 0 ? (
            <>
              <div className="space-y-6">
                {visiblePlans.map((plan, idx) => (
                  <InstagramPlanPost
                    key={plan.id}
                    plan={plan}
                    priority={idx === 0}
                    onOpenComments={setCommentsPlan}
                  />
                ))}
              </div>
              <div
                ref={loadMoreRef}
                className="flex h-16 items-center justify-center"
                aria-live="polite"
              >
                {hasMore && <Loader2 className="h-5 w-5 animate-spin text-[var(--color-primary)]" />}
              </div>
            </>
          ) : (
            <EmptyStateCard
              title={t("empty")}
              description={searchQuery ? t("emptyHelpSearch") : t("emptyHelpExplore")}
              imageSrc="/images/mascot-introuvable.png"
              imageAlt="Mascotte introuvable"
              actionLabel={searchQuery || mediaFilter !== "all" ? t("reset") : t("emptyAction")}
              onAction={() => {
                setSearchQuery("");
                setSelectedCategory(null);
                setMediaFilter("all");
                setVisibleCount(FEED_PAGE_SIZE);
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
                <Clapperboard className="h-5 w-5 text-white" />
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
