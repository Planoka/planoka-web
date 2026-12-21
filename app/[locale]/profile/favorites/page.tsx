"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { motion, AnimatePresence } from "motion/react";
import {
  Bookmark,
  Zap,
  MessageCircle,
  Search,
  Grid3X3,
  List,
  ArrowUpDown,
  Trash2,
  X,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyStateCard } from "@/components/common/EmptyStateCard";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { useMyFavorites } from "@/hooks/useUsers";
import { useFavoritePlan } from "@/hooks/usePlans";
import { useCategories } from "@/hooks/useCategories";
import { getCategoryIcon, getCategoryLabel } from "@/lib/category-meta";
import { cn, getCloudinaryImageUrl, getCloudinaryVideoPoster } from "@/lib/utils";
import type { Plan } from "@/types";

const CATEGORY_MAP: Record<string, { fr: string; en: string }> = {
  "cat-1": { fr: "Restauration", en: "Restaurants" },
  "cat-2": { fr: "Loisirs", en: "Leisure" },
  "cat-3": { fr: "Sorties", en: "Outings" },
  "cat-4": { fr: "Shopping", en: "Shopping" },
  "cat-5": { fr: "Services", en: "Services" },
  "cat-6": { fr: "Santé", en: "Health" },
  "cat-7": { fr: "Éducation", en: "Education" },
  "cat-8": { fr: "Sport", en: "Sport" },
};

type SortKey = "recent" | "oldest" | "alpha" | "alphaDesc" | "boosted";

const SORT_OPTIONS: SortKey[] = ["recent", "oldest", "alpha", "alphaDesc", "boosted"];

function sortPlans(plans: Plan[], sort: SortKey): Plan[] {
  const sorted = [...plans];
  switch (sort) {
    case "recent":
      return sorted.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    case "oldest":
      return sorted.sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    case "alpha":
      return sorted.sort((a, b) => a.titre.localeCompare(b.titre, "fr"));
    case "alphaDesc":
      return sorted.sort((a, b) => b.titre.localeCompare(a.titre, "fr"));
    case "boosted":
      return sorted.sort((a, b) => b.boosts_count - a.boosts_count);
    default:
      return sorted;
  }
}

export default function FavoritesPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("favorites");
  const tCommon = useTranslations("common");
  const { data: allFavorites = [], isLoading: favoritesLoading } = useMyFavorites();
  const { data: categories = [] } = useCategories();
  const favoritePlan = useFavoritePlan();

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("recent");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [undoToast, setUndoToast] = useState<{ plan: Plan } | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  const favoritePlans = useMemo(() => {
    let filtered = [...allFavorites];

    if (search.trim()) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.titre.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.ville.toLowerCase().includes(q)
      );
    }

    if (selectedCategory) {
      filtered = filtered.filter(
        (p) =>
          p.category?.id === selectedCategory ||
          p.categorie_id === selectedCategory ||
          p.category_ids?.includes(selectedCategory) ||
          p.category?.slug === selectedCategory ||
          p.categories?.some((c) => c.id === selectedCategory)
      );
    }

    return sortPlans(filtered, sort);
  }, [allFavorites, search, selectedCategory, sort]);

  const removeWithUndo = (plan: Plan) => {
    favoritePlan.mutate(plan.id);
    setUndoToast({ plan });
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => setUndoToast(null), 5000);
  };

  const handleUndo = () => {
    if (undoToast) {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      favoritePlan.mutate(undoToast.plan.id);
      setUndoToast(null);
    }
  };

  const handleClearAll = async () => {
    const toRemove = [...allFavorites];
    setClearAllOpen(false);
    for (const p of toRemove) {
      try {
        await favoritePlan.mutateAsync(p.id);
      } catch {
        break;
      }
    }
  };

  const getCategoryName = (cat: Plan["categorie_id"]) => {
    const found = categories.find((c) => c.id === cat || c.slug === cat);
    if (found) return getCategoryLabel(found, locale);
    const name = CATEGORY_MAP[cat];
    return name ? name[locale as "fr" | "en"] : "Plan";
  };

  if (favoritesLoading) {
    return (
      <div className="flex min-h-[calc(100vh-64px)] w-full items-center justify-center bg-[var(--color-bg-page)]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--color-primary)] border-t-transparent" />
      </div>
    );
  }

  if (allFavorites.length === 0) {
    return (
      <div className="flex min-h-[calc(100vh-64px)] w-full flex-col items-center justify-center overflow-hidden bg-[var(--color-bg-page)] px-4 py-8 text-center sm:py-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35 }}
          className="mx-auto flex max-w-md flex-col items-center justify-center"
        >
          <div className="relative mb-5 flex items-center justify-center">
            <Image
              src="/images/mascot-favorites.png"
              alt="Mascotte Planoka"
              width={240}
              height={220}
              priority
              className="h-44 w-44 object-contain drop-shadow-sm sm:h-52 sm:w-52"
            />
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
            {t("collectionTitle")}
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--color-text-tertiary)]">
            {t("emptySavedDesc")}
          </p>

          <div className="mt-6">
            <Button
              className="cursor-pointer rounded-full bg-[var(--color-primary)] px-8 py-2.5 text-sm font-semibold text-white shadow-md transition duration-200 hover:scale-105 hover:brightness-95 active:scale-95"
              onClick={() => router.push(`/${locale}/plans`)}
            >
              {t("exploreButton")}
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-page)] pb-28 md:pb-12">
      {/* ═══ HEADER ═══ */}
      <section className="relative overflow-hidden border-b border-[var(--color-border)] bg-[var(--color-bg-card)] pt-8 pb-6 sm:pt-12 sm:pb-8">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-32 -left-32 h-64 w-64 rounded-full bg-[var(--color-primary)]/5 blur-3xl" />
          <div className="absolute -top-16 -right-32 h-64 w-64 rounded-full bg-[var(--color-primary)]/5 blur-3xl" />
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-primary)]/10">
                <Bookmark className="h-7 w-7 text-[var(--color-primary)]" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
                  {t("collectionTitle")}
                </h1>
                <p className="mt-1 text-sm text-[var(--color-text-tertiary)]">{t("subtitle")}</p>
              </div>
              <div className="sm:ml-auto">
                <Badge variant="secondary" className="rounded-full px-3 py-1 text-sm">
                  <Bookmark className="mr-1 h-3.5 w-3.5 fill-[var(--color-primary)] text-[var(--color-primary)]" />
                  {t("count", { count: allFavorites.length })}
                </Badge>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ═══ TOOLBAR ═══ */}
      {allFavorites.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="sticky top-16 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg-card)]/80 backdrop-blur-xl"
        >
          <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
            {/* Search */}
            <div className="relative mb-3">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-text-tertiary)]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("search")}
                className="h-10 rounded-xl border-[var(--color-border)] bg-[var(--color-bg-surface)] pr-10 pl-10 text-sm"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Category pills */}
            <div className="mb-3 flex scrollbar-none gap-2 overflow-x-auto pb-1">
              <button
                onClick={() => setSelectedCategory(null)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
                  !selectedCategory
                    ? "bg-[var(--color-primary)] text-white shadow-sm"
                    : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-primary-light)] hover:text-[var(--color-primary)]"
                )}
              >
                {t("filter.all")}
              </button>
              {categories.map((cat) => {
                const Icon = getCategoryIcon(cat.slug);
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(isSelected ? null : cat.id)}
                    className={cn(
                      "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
                      isSelected
                        ? "text-white shadow-sm"
                        : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                    )}
                    style={isSelected ? { backgroundColor: cat.couleur } : undefined}
                  >
                    <Icon
                      size={14}
                      className={isSelected ? "text-white" : ""}
                      style={{ color: !isSelected ? cat.couleur : undefined }}
                    />
                    {getCategoryLabel(cat, locale)}
                  </button>
                );
              })}
            </div>

            {/* Sort + View + Actions */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ArrowUpDown className="h-3.5 w-3.5 text-[var(--color-text-tertiary)]" />
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="cursor-pointer rounded-lg border-0 bg-transparent text-xs font-medium text-[var(--color-text-secondary)] outline-none"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {t(`sort.${opt}`)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  variant={view === "grid" ? "secondary" : "ghost"}
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setView("grid")}
                  aria-label={t("grid")}
                >
                  <Grid3X3 className="h-4 w-4" />
                </Button>
                <Button
                  variant={view === "list" ? "secondary" : "ghost"}
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setView("list")}
                  aria-label={t("list")}
                >
                  <List className="h-4 w-4" />
                </Button>

                <div className="mx-1 h-4 w-px bg-[var(--color-border)]" />

                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 text-xs text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 hover:text-[var(--color-danger)]"
                  onClick={() => setClearAllOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t("clearAll")}</span>
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* ═══ CONTENT ═══ */}
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <AnimatePresence mode="wait">
          {allFavorites.length === 0 ? (
            /* ═══ EMPTY STATE ═══ */
            <motion.div
              key="empty"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.35 }}
            >
              <EmptyStateCard
                title={t("collectionTitle")}
                description={t("emptySavedDesc")}
                imageSrc="/images/mascot-favorites.png"
                imageAlt="Mascotte Planoka"
                actionLabel={t("exploreButton")}
                onAction={() => window.location.assign(`/${locale}`)}
              />
            </motion.div>
          ) : favoritePlans.length === 0 ? (
            /* ═══ NO RESULTS ═══ */
            <motion.div
              key="no-results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center justify-center py-16 text-center"
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-bg-surface)]">
                <Search className="h-7 w-7 text-[var(--color-text-tertiary)]" />
              </div>
              <p className="text-sm text-[var(--color-text-tertiary)]">{t("empty")}</p>
            </motion.div>
          ) : view === "grid" ? (
            /* ═══ GRID VIEW ═══ */
            <motion.div
              key="grid"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {favoritePlans.map((plan, i) => (
                <FavoriteGridCard
                  key={plan.id}
                  plan={plan}
                  index={i}
                  locale={locale}
                  onRemove={removeWithUndo}
                  getCategoryName={getCategoryName}
                />
              ))}
            </motion.div>
          ) : (
            /* ═══ LIST VIEW ═══ */
            <motion.div
              key="list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-3"
            >
              {favoritePlans.map((plan, i) => (
                <FavoriteListCard
                  key={plan.id}
                  plan={plan}
                  index={i}
                  locale={locale}
                  onRemove={removeWithUndo}
                  getCategoryName={getCategoryName}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ═══ UNDO TOAST ═══ */}
      <AnimatePresence>
        {undoToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] px-4 py-3 shadow-lg md:bottom-8"
          >
            <p className="text-sm text-[var(--color-text-secondary)]">{t("removed")}</p>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 text-xs font-semibold text-[var(--color-primary)]"
              onClick={handleUndo}
            >
              <Undo2 className="h-3.5 w-3.5" />
              {t("undo")}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ CLEAR ALL DIALOG ═══ */}
      <Dialog open={clearAllOpen} onOpenChange={setClearAllOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("clearAllConfirm")}</DialogTitle>
            <DialogDescription>{t("clearAllDesc")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost" size="sm">
                {tCommon("cancel")}
              </Button>
            </DialogClose>
            <Button
              size="sm"
              className="bg-[var(--color-danger)] text-white hover:brightness-90"
              onClick={handleClearAll}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              {t("clearAll")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ═══ GRID CARD ═══ */
function FavoriteGridCard({
  plan,
  index,
  locale,
  onRemove,
  getCategoryName,
}: {
  plan: Plan;
  index: number;
  locale: string;
  onRemove: (plan: Plan) => void;
  getCategoryName: (cat: string) => string;
}) {
  const catColor = plan.category?.couleur ?? "#E8610A";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20, scale: 0.95 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.05, 0.3) }}
    >
      <Link
        href={`/${locale}/plans/${plan.id}`}
        className="group relative flex flex-col overflow-hidden rounded-2xl bg-[var(--color-bg-card)] shadow-sm transition-all hover:shadow-lg"
      >
        {/* Image / Video poster */}
        <div className="relative h-48 overflow-hidden sm:h-52">
          {(() => {
            const mediaImg =
              getCloudinaryImageUrl(plan.image_url, 600) ??
              getCloudinaryVideoPoster(plan.video_url);
            return mediaImg ? (
              <Image
                src={mediaImg}
                alt={plan.titre}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-105"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--color-primary-light)] to-[var(--color-bg-surface)]">
                <Bookmark className="h-10 w-10 text-[var(--color-primary)]/30" />
              </div>
            );
          })()}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

          {/* Category badge */}
          <span
            className="absolute top-3 left-3 z-10 rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wider text-white uppercase backdrop-blur-sm"
            style={{ backgroundColor: `${catColor}CC` }}
          >
            {getCategoryName(plan.categorie_id)}
          </span>

          {/* Remove button (toujours visible sur tactile mobile) */}
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onRemove(plan);
            }}
            className="interactive-icon-btn absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-bg-card)]/90 text-[var(--color-primary)] opacity-100 backdrop-blur-sm md:opacity-0 md:group-hover:opacity-100"
            aria-label="Retirer des favoris"
          >
            <Bookmark className="h-4 w-4 fill-[var(--color-primary)]" />
          </button>

          {/* Bottom info */}
          <div className="absolute right-0 bottom-0 left-0 z-10 p-3">
            <h3 className="line-clamp-2 text-base leading-tight font-bold text-white drop-shadow-sm">
              {plan.titre}
            </h3>
            <p className="mt-1 flex items-center gap-1 text-[12px] text-white/75">
              <span>{plan.ville}</span>
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-3 py-2.5">
          <div className="flex items-center gap-3 text-[11px] text-[var(--color-text-tertiary)]">
            <span className="flex items-center gap-1">
              <Zap className="h-3 w-3" />
              {plan.boosts_count}
            </span>
            <span className="flex items-center gap-1">
              <MessageCircle className="h-3 w-3" />
              {plan.comments_count}
            </span>
          </div>
          <span className="text-[11px] text-[var(--color-text-tertiary)]">
            {new Date(plan.created_at).toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US", {
              day: "numeric",
              month: "short",
            })}
          </span>
        </div>
      </Link>
    </motion.div>
  );
}

/* ═══ LIST CARD ═══ */
function FavoriteListCard({
  plan,
  index,
  locale,
  onRemove,
  getCategoryName,
}: {
  plan: Plan;
  index: number;
  locale: string;
  onRemove: (plan: Plan) => void;
  getCategoryName: (cat: string) => string;
}) {
  const catColor = plan.category?.couleur ?? "#E8610A";

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20, scale: 0.95 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.3) }}
    >
      <Link
        href={`/${locale}/plans/${plan.id}`}
        className="group flex gap-4 overflow-hidden rounded-2xl bg-[var(--color-bg-card)] p-3 shadow-sm transition-all hover:shadow-md"
      >
        {/* Thumbnail */}
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl sm:h-28 sm:w-28">
          {(() => {
            const mediaImg =
              getCloudinaryImageUrl(plan.image_url, 256, "fill") ??
              getCloudinaryVideoPoster(plan.video_url);
            return mediaImg ? (
              <Image
                src={mediaImg}
                alt={plan.titre}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-105"
                sizes="112px"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--color-primary-light)] to-[var(--color-bg-surface)]">
                <Bookmark className="h-8 w-8 text-[var(--color-primary)]/30" />
              </div>
            );
          })()}
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col justify-between py-0.5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <span
                  className="mb-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase"
                  style={{ backgroundColor: catColor }}
                >
                  {getCategoryName(plan.categorie_id)}
                </span>
                <h3 className="line-clamp-1 text-sm font-bold text-[var(--color-text-primary)]">
                  {plan.titre}
                </h3>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--color-text-tertiary)]">
                  <span>{plan.ville}</span>
                  <span>&bull;</span>
                  <span>
                    {new Date(plan.created_at).toLocaleDateString(
                      locale === "fr" ? "fr-FR" : "en-US",
                      { day: "numeric", month: "short" }
                    )}
                  </span>
                </p>
              </div>

              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onRemove(plan);
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--color-primary)] transition-all hover:bg-[var(--color-primary-light)]"
                aria-label="Retirer des favoris"
              >
                <Bookmark className="h-4 w-4 fill-[var(--color-primary)]" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-[var(--color-text-tertiary)]">
            <span className="flex items-center gap-1">
              <Zap className="h-3 w-3" />
              {plan.boosts_count}
            </span>
            <span className="flex items-center gap-1">
              <MessageCircle className="h-3 w-3" />
              {plan.comments_count}
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
