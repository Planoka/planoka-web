"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Search, Flame, Clock, Sparkles, Loader2, User as UserIcon } from "lucide-react";
import { CategoryPills } from "@/components/feed/CategoryPills";
import { PlanCard } from "@/components/plans/PlanCard";
import { usePlans } from "@/hooks/usePlans";
import { useGlobalSearch } from "@/hooks/useSearch";
import { useDebounce } from "@/hooks/useDebounce";
import { EmptyStateCard } from "@/components/common/EmptyStateCard";
import { cn } from "@/lib/utils";
import { FEED_PAGE_SIZE } from "@/lib/constants";

function PlansPageContent() {
  const t = useTranslations("feed");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [sortBy, setSortBy] = useState<"recent" | "popular">("recent");
  const [visibleCount, setVisibleCount] = useState(FEED_PAGE_SIZE);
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
  }, [plans, isSearching, searchResults, selectedCategory, searchQuery, sortBy]);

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

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || !hasMore) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisibleCount((count) => count + FEED_PAGE_SIZE);
        }
      },
      { rootMargin: "300px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore]);

  return (
    <div className="min-h-screen bg-[var(--color-bg-page)] pt-6 pb-8 sm:pt-8 sm:pb-0">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-4">
          <h1 className="text-3xl font-bold text-[var(--color-text-primary)]">{t("latest")}</h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Découvrez des pépites autour de vous
          </p>
        </div>

        {/* Sticky Search & Sort */}
        <div className="sticky top-16 z-30 -mx-4 mb-6 border-b border-[var(--color-border)]/60 bg-[var(--color-bg-page)]/95 px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="flex w-full items-center gap-2 sm:gap-3">
            <div className="flex flex-1 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] px-3 py-2.5 transition-all focus-within:border-[var(--color-border)] sm:max-w-md">
              <Search className="h-4 w-4 shrink-0 text-[var(--color-text-tertiary)]" />
              <input
                type="text"
                placeholder="Rechercher un plan, une ville..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full bg-transparent text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]"
              />
            </div>
            <div className="flex shrink-0 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)]">
              <button
                onClick={() => handleSortChange("recent")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium transition-all",
                  sortBy === "recent"
                    ? "bg-[var(--color-primary)] text-white"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)]"
                )}
              >
                <Clock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Récents</span>
              </button>
              <button
                onClick={() => handleSortChange("popular")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium transition-all",
                  sortBy === "popular"
                    ? "bg-[var(--color-primary)] text-white"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)]"
                )}
              >
                <Flame className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Populaires</span>
              </button>
            </div>
          </div>
        </div>

        {/* Categories */}
        <div className="mb-8 overflow-hidden">
          <CategoryPills selected={selectedCategory} onSelect={handleCategoryChange} />
        </div>

        {/* Matching creators from /api/search */}
        {isSearching && searchResults && searchResults.users.length > 0 && (
          <div className="mb-6">
            <p className="mb-2 text-xs font-bold tracking-wider text-[var(--color-text-tertiary)] uppercase">
              Créateurs ({searchResults.users.length})
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {searchResults.users.map((u) => (
                <Link
                  key={u.id}
                  href={`/${locale}/users/${u.id}`}
                  className="flex shrink-0 items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-bg-card)] px-3.5 py-2 text-sm font-medium text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)]"
                >
                  <UserIcon className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                  <span>{u.nom}</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Results count */}
        <div className="mb-4 flex items-center gap-2">
          {isSearchingApi ? (
            <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
          ) : (
            <Sparkles className="h-4 w-4 text-[var(--color-primary)]" />
          )}
          <p className="text-sm font-medium text-[var(--color-text-secondary)]">
            {filteredAndSortedPlans.length} plan{filteredAndSortedPlans.length !== 1 ? "s" : ""}{" "}
            disponible{filteredAndSortedPlans.length !== 1 ? "s" : ""}
          </p>
        </div>

        {/* Plans Grid */}
        {isLoading && plans.length === 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: FEED_PAGE_SIZE }).map((_, i) => (
              <div
                key={i}
                className="h-[340px] w-full animate-pulse rounded-2xl bg-[var(--color-border)]"
              />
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visiblePlans.map((plan) => (
                <PlanCard key={plan.id} plan={plan} />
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
            actionLabel={searchQuery ? t("reset") : t("emptyAction")}
            onAction={() => {
              setSearchQuery("");
              setSelectedCategory(null);
              setVisibleCount(FEED_PAGE_SIZE);
            }}
          />
        )}
      </div>
    </div>
  );
}

export default function PlansPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: FEED_PAGE_SIZE }).map((_, i) => (
              <div
                key={i}
                className="h-[340px] w-full animate-pulse rounded-2xl bg-[var(--color-border)]"
              />
            ))}
          </div>
        </div>
      }
    >
      <PlansPageContent />
    </Suspense>
  );
}
