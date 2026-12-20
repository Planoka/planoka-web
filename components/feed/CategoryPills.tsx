"use client";

import { useLocale } from "next-intl";
import { m } from "motion/react";
import { useCategories } from "@/hooks/useCategories";
import { getCategoryIcon, getCategoryLabel } from "@/lib/category-meta";
import { cn } from "@/lib/utils";
import { useMotionLevel, useMotionVisibility } from "@/lib/motion";

type CategoryPillsProps = {
  selected: string | null;
  onSelect: (categoryId: string | null) => void;
  marquee?: boolean;
};

export function CategoryPills({ selected, onSelect, marquee = false }: CategoryPillsProps) {
  const locale = useLocale();
  const { data: categories = [], isLoading } = useCategories();
  const motionLevel = useMotionLevel();
  const { ref, isVisible } = useMotionVisibility<HTMLDivElement>();

  return (
    <div
      ref={ref}
      className={cn(
        "category-pills-viewport pb-2 scrollbar-none",
        marquee && motionLevel !== "off" && isVisible && "category-pills-active"
      )}
      onMouseEnter={(event) => event.currentTarget.classList.add("category-pills-paused")}
      onMouseLeave={(event) => event.currentTarget.classList.remove("category-pills-paused")}
      onFocusCapture={(event) => event.currentTarget.classList.add("category-pills-paused")}
      onBlurCapture={(event) => event.currentTarget.classList.remove("category-pills-paused")}
    >
      <div className={cn("category-pills-track flex w-max gap-2", marquee && "category-pills-motion")}>
      <button
        type="button"
        aria-pressed={selected === null}
        onClick={() => onSelect(null)}
        className={cn(
          "interactive flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium md:min-h-0",
          selected === null
            ? "bg-[var(--color-primary)] text-white"
            : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-primary-light)] hover:text-[var(--color-primary)]"
        )}
      >
        {locale === "en" ? "All" : "Tous"}
      </button>

      {isLoading
        ? Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-9 w-28 shrink-0 animate-pulse rounded-full bg-[var(--color-border)]"
            />
          ))
        : categories.map((cat) => {
            const Icon = getCategoryIcon(cat.slug);
            const isSelected = selected === cat.id || selected === cat.slug;
            return (
              <m.button
                key={cat.id}
                type="button"
                aria-pressed={isSelected}
                whileHover={motionLevel === "off" ? undefined : { scale: 1.03 }}
                whileTap={motionLevel === "off" ? undefined : { scale: 0.97 }}
                onClick={() => onSelect(isSelected ? null : cat.id)}
                className={cn(
                  "interactive flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium md:min-h-0",
                  isSelected
                    ? "text-white"
                    : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-primary-light)]"
                )}
                style={isSelected ? { backgroundColor: cat.couleur } : undefined}
              >
                <Icon className="h-4 w-4" />
                {getCategoryLabel(cat, locale)}
              </m.button>
            );
          })}
      {marquee && categories.length > 0 && (
        <div className="contents" aria-hidden="true">
          {categories.map((cat) => {
            const Icon = getCategoryIcon(cat.slug);
            return (
              <span
                key={`clone-${cat.id}`}
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-bg-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text-secondary)]"
              >
                <Icon className="h-4 w-4" />
                {getCategoryLabel(cat, locale)}
              </span>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
