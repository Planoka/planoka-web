"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import { Search, Flame, Clock, Sparkles, Loader2, X } from "lucide-react";
import { CategoryPills } from "@/components/feed/CategoryPills";
import { PlanCard } from "@/components/plans/PlanCard";
import { usePlans } from "@/hooks/usePlans";
import { EmptyStateCard } from "@/components/common/EmptyStateCard";
import { cn } from "@/lib/utils";
import { FEED_PAGE_SIZE } from "@/lib/constants";

export default function PlansPage() {
  const t = useTranslations("feed");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "popular">("recent");
  const [visibleCount, setVisibleCount] = useState(FEED_PAGE_SIZE);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const categoryMap: Record<string, string> = {
    restauration: "cat-1",
    loisirs: "cat-2",
    sorties: "cat-3",
    shopping: "cat-4",
    services: "cat-5",
    sante: "cat-6",
    education: "cat-7",
    sport: "cat-8",
  };
  const categoryId = selectedCategory ? categoryMap[selectedCategory] : null;

  const { data: plans = [], isLoading } = usePlans(categoryId);

  const filteredAndSortedPlans = useMemo(() => {
    let result = [...plans];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (p) => p.titre.toLowerCase().includes(query) || p.ville.toLowerCase().includes(query)
      );
    }

    if (sortBy === "recent") {
      result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    } else {
      result.sort((a, b) => b.boosts_count - a.boosts_count);
    }

    return result;
  }, [plans, searchQuery, sortBy]);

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
  }, [hasMore, visibleCount]);

  return (
    <div className="min-h-screen bg-[var(--color-bg-page)] pt-16 pb-24 sm:pt-20 sm:pb-0">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Page Title */}
        <div className="pt-4 pb-2 sm:pt-6">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
              {t("latest")}
            </h1>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              Découvrez des pépites autour de vous
            </p>
          </motion.div>
        </div>
      </div>

      {/* Sticky Search & Sort Bar */}
      <div className="sticky top-16 z-30 mb-6 border-b border-[var(--color-border)]/60 bg-[var(--color-bg-page)]/95 py-2.5 backdrop-blur-md shadow-xs transition-shadow">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8">
          {/* Search Input */}
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] px-3 py-2 transition-all focus-within:border-[var(--color-border-strong)] focus-within:ring-0">
            <Search className="h-4 w-4 shrink-0 text-[var(--color-text-tertiary)]" />
            <input
              type="text"
              placeholder="Rechercher un plan, une ville..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full bg-transparent text-sm text-[var(--color-text-primary)] outline-none focus:outline-none focus:ring-0 placeholder:text-[var(--color-text-tertiary)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => handleSearchChange("")}
                className="rounded-full p-1 text-[var(--color-text-tertiary)] hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)] transition-colors"
                aria-label="Effacer la recherche"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Sort controls */}
          <div className="flex shrink-0 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)]">
            <button
              type="button"
              onClick={() => handleSortChange("recent")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-all",
                sortBy === "recent"
                  ? "bg-[var(--color-primary)] text-white"
                  : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)]"
              )}
              aria-label="Trier par récents"
            >
              <Clock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Récents</span>
            </button>
            <button
              type="button"
              onClick={() => handleSortChange("popular")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-all",
                sortBy === "popular"
                  ? "bg-[var(--color-primary)] text-white"
                  : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)]"
              )}
              aria-label="Trier par populaires"
            >
              <Flame className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Populaires</span>
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Categories */}
        <div className="mb-8 overflow-hidden">
          <CategoryPills selected={selectedCategory} onSelect={handleCategoryChange} />
        </div>

        {/* Results count */}
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--color-primary)]" />
          <p className="text-sm font-medium text-[var(--color-text-secondary)]">
            {filteredAndSortedPlans.length} plan{filteredAndSortedPlans.length !== 1 ? "s" : ""} disponible{filteredAndSortedPlans.length !== 1 ? "s" : ""}
          </p>
        </div>

        {/* Masonry Grid */}
        {isLoading ? (
          <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
            {Array.from({ length: FEED_PAGE_SIZE }).map((_, i) => (
              <div key={i} className="mb-4 h-[300px] w-full animate-pulse rounded-2xl bg-[var(--color-border)]" />
            ))}
          </div>
        ) : visiblePlans.length > 0 ? (
          <>
            <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
              {visiblePlans.map((plan) => (
                <PlanCard key={plan.id} plan={plan} />
              ))}
            </div>
            <div ref={loadMoreRef} className="flex h-16 items-center justify-center" aria-live="polite">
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
