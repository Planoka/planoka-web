"use client";

import { Suspense, useState, useCallback, useMemo, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { motion, AnimatePresence } from "motion/react";
import { Search, X, Loader2, Crosshair, Flame } from "lucide-react";
import { toast } from "sonner";
import { CategoryFilter } from "@/components/explore/CategoryFilter";
import { PlanBottomSheet } from "@/components/explore/PlanBottomSheet";
import { EmptyStateCard } from "@/components/common/EmptyStateCard";
import { useMapSearchPlans, usePlans } from "@/hooks/usePlans";
import { useGlobalSearch } from "@/hooks/useSearch";
import { useDebounce } from "@/hooks/useDebounce";
import { getApiErrorMessage } from "@/lib/api";
import type { Plan } from "@/types";

/* ── Lazy-load the map to avoid SSR issues with Leaflet ── */
const ExploreMap = dynamic(
  () => import("@/components/explore/ExploreMap").then((mod) => mod.ExploreMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[var(--color-bg-page)]">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary)]" />
      </div>
    ),
  }
);

function ExplorePageContent() {
  const t = useTranslations("explore");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const targetPlanId = searchParams.get("planId");

  /* ── State ── */
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [dismissedUrlPlanId, setDismissedUrlPlanId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const debouncedQuery = useDebounce(searchQuery.trim(), 350);

  const {
    data: mapPlans = [],
    isLoading: isMapLoading,
    isError: isMapError,
    error: mapError,
    refetch: refetchMap,
  } = useMapSearchPlans(
    debouncedQuery
      ? {
          ville: debouncedQuery,
          categoryId: selectedCategory !== "all" ? selectedCategory : undefined,
        }
      : {
          categoryId: selectedCategory !== "all" ? selectedCategory : undefined,
        }
  );
  const {
    data: fallbackPlans = [],
    isLoading: isPlansLoading,
    isError: isPlansError,
    error: plansError,
    refetch: refetchPlans,
  } = usePlans(selectedCategory !== "all" ? selectedCategory : null);
  const { data: globalSearch, isFetching: isSearching } = useGlobalSearch(searchQuery);
  const isLoading = isMapLoading || isPlansLoading || isSearching;
  const hasApiError = isMapError && isPlansError;
  const allPlans = useMemo(() => {
    if (debouncedQuery.length >= 2) {
      if (globalSearch && globalSearch.plans.length > 0) return globalSearch.plans;
      if (mapPlans.length > 0) return mapPlans;
      return fallbackPlans;
    }
    return mapPlans.length > 0 ? mapPlans : fallbackPlans;
  }, [debouncedQuery, globalSearch, mapPlans, fallbackPlans]);
  const [userPosition, setUserPosition] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [flyTo, setFlyTo] = useState<[number, number] | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof window === "undefined" ? true : window.navigator.onLine
  );

  const handleLocateMe = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("La géolocalisation n'est pas supportée.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setUserPosition(coords);
        setFlyTo(coords);
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast.error("Impossible d'obtenir votre position.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  /* ── Filtered plans ── */
  const filteredPlans = useMemo(() => {
    let plans = allPlans.filter((p) => p.latitude != null && p.longitude != null);

    if (selectedCategory !== "all") {
      plans = plans.filter(
        (p) =>
          p.categorie_id === selectedCategory ||
          p.category?.id === selectedCategory ||
          p.categories?.some((c) => c.id === selectedCategory)
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      plans = plans.filter(
        (p) =>
          p.titre.toLowerCase().includes(q) ||
          p.ville.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }

    return plans;
  }, [allPlans, selectedCategory, searchQuery]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const targetPlanFromUrl = useMemo(() => {
    if (!targetPlanId) return null;
    return allPlans.find((p) => p.id === targetPlanId) ?? null;
  }, [allPlans, targetPlanId]);

  const effectiveSelectedPlan =
    selectedPlan ??
    (targetPlanFromUrl && targetPlanFromUrl.id !== dismissedUrlPlanId ? targetPlanFromUrl : null);

  const effectiveFlyTo =
    flyTo ??
    (effectiveSelectedPlan?.latitude != null && effectiveSelectedPlan?.longitude != null
      ? ([effectiveSelectedPlan.latitude, effectiveSelectedPlan.longitude] as [number, number])
      : null);

  /* ── Handlers ── */
  const handleSelectPlan = useCallback((plan: Plan) => {
    setSelectedPlan(plan);
    if (plan.latitude && plan.longitude) {
      setFlyTo([plan.latitude, plan.longitude]);
    }
  }, []);

  const handleClosePlan = useCallback(() => {
    setSelectedPlan(null);
    if (targetPlanFromUrl) {
      setDismissedUrlPlanId(targetPlanFromUrl.id);
    }
  }, [targetPlanFromUrl]);

  const handleCategoryChange = useCallback((catId: string) => {
    setSelectedCategory(catId);
    setSelectedPlan(null);
  }, []);

  return (
    <div className="relative h-[calc(100dvh-140px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full overflow-hidden md:h-[calc(100dvh-64px)]">
      {/* ═══ Category Filters ═══ */}
      <div className="absolute top-0 right-0 left-0 z-[1000]">
        <div className="flex items-center gap-2 pr-14">
          <CategoryFilter
            selected={selectedCategory}
            onSelect={handleCategoryChange}
            className="flex-1"
          />
        </div>

        {/* Search toggle button */}
        <button
          onClick={() => setShowSearch(!showSearch)}
          className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-bg-card)] text-[var(--color-primary)] shadow-lg transition-all hover:scale-105 active:scale-95"
          aria-label="Search"
        >
          <Search size={18} />
        </button>
      </div>

      {/* ═══ Search Bar (expandable) ═══ */}
      <AnimatePresence>
        {showSearch && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-16 right-3 left-3 z-[1001]"
          >
            <div className="flex items-center gap-2 rounded-2xl border-none bg-[var(--color-bg-card)] px-4 py-2.5 shadow-xl ring-0 outline-none focus-within:border-none focus-within:ring-0 focus-within:outline-none">
              <Search size={16} className="text-[var(--color-text-tertiary)]" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("searchPlaceholder")}
                className="flex-1 !border-none bg-transparent text-sm text-[var(--color-text-primary)] !ring-0 !outline-none placeholder:text-[var(--color-text-tertiary)] focus:!border-none focus:!ring-0 focus:!outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="text-[var(--color-text-tertiary)]"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <div className="mt-2 px-1">
              <span className="rounded-full bg-[var(--color-bg-card)] px-3 py-1 text-xs font-medium text-[var(--color-text-secondary)] shadow-sm">
                {t("plansFound", { count: filteredPlans.length })}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ MAP CONTAINER (z-0) ═══ */}
      <div className="absolute inset-0 z-0">
        <ExploreMap
          plans={filteredPlans}
          onSelectPlan={handleSelectPlan}
          userPosition={userPosition}
          flyTo={effectiveFlyTo}
        />
      </div>

      {/* Empty States */}
      {!isOnline && filteredPlans.length === 0 ? (
        <div className="absolute inset-x-0 top-32 z-[1001] px-4">
          <EmptyStateCard
            title={t("offlineTitle")}
            description={t("offlineDesc")}
            imageSrc="/images/mascot-offline.png"
            imageAlt="Mascotte Planoka"
            actionLabel={t("retry")}
            onAction={() => window.location.reload()}
            className="max-w-2xl"
          />
        </div>
      ) : null}

      {isLoading && filteredPlans.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-[1001] flex items-center justify-center">
          <div className="rounded-full bg-[var(--color-bg-card)] p-3 shadow-lg">
            <Loader2 className="h-6 w-6 animate-spin text-[var(--color-primary)]" />
          </div>
        </div>
      )}

      {!isLoading && isOnline && hasApiError && filteredPlans.length === 0 && (
        <div className="absolute inset-x-0 top-32 z-[1001] px-4">
          <EmptyStateCard
            title={locale === "en" ? "Unable to load map plans" : "Impossible de charger la carte"}
            description={getApiErrorMessage(
              mapError ?? plansError,
              locale === "en"
                ? "The server returned an error. Please try again."
                : "Le serveur a renvoyé une erreur. Veuillez réessayer."
            )}
            imageSrc="/images/mascot-offline.png"
            imageAlt="Mascotte Planoka"
            actionLabel={t("retry")}
            onAction={() => {
              void refetchMap();
              void refetchPlans();
            }}
            className="max-w-2xl"
          />
        </div>
      )}

      {!isLoading && isOnline && !hasApiError && filteredPlans.length === 0 && (
        <div className="absolute inset-x-0 top-32 z-[1001] px-4">
          <EmptyStateCard
            title={t("noResultsTitle")}
            description={t("noResultsDesc")}
            imageSrc="/images/mascot-introuvable.png"
            imageAlt="Mascotte Planoka"
            actionLabel={searchQuery ? t("clearSearch") : t("clearFilters")}
            onAction={() => {
              setSearchQuery("");
              setSelectedCategory("all");
            }}
            className="max-w-2xl"
          />
        </div>
      )}

      {/* ═══ Discover TikTok Feed + My Location Buttons ═══ */}
      <div className="pointer-events-none absolute right-4 bottom-6 left-4 z-[999] flex items-center justify-between">
        <Link
          href={`/${locale}/search/discover`}
          className="pointer-events-auto flex items-center gap-2 rounded-full bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-white shadow-xl transition-all hover:brightness-110 active:scale-95"
        >
          <Flame size={16} className="fill-white" />
          {t("discover")}
        </Link>

        <button
          type="button"
          onClick={handleLocateMe}
          disabled={locating}
          aria-label={t("myLocation")}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-bg-card)] text-[var(--color-primary)] shadow-xl transition-all hover:scale-105 active:scale-95 disabled:opacity-60"
        >
          {locating ? <Loader2 size={18} className="animate-spin" /> : <Crosshair size={18} />}
        </button>
      </div>

      {/* ═══ Plan Bottom Sheet ═══ */}
      <PlanBottomSheet
        plan={effectiveSelectedPlan}
        onClose={handleClosePlan}
        viewLabel={t("viewPlan")}
        boostsLabel={t("boosts")}
        commentsLabel={t("comments")}
      />
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-140px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full items-center justify-center bg-[var(--color-bg-page)] md:h-[calc(100dvh-64px)]">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary)]" />
        </div>
      }
    >
      <ExplorePageContent />
    </Suspense>
  );
}
