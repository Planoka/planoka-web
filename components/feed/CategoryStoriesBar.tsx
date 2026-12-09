"use client";

import Link from "next/link";
import { useLocale } from "next-intl";
import { Clapperboard, LayoutGrid } from "lucide-react";
import { useCategories } from "@/hooks/useCategories";
import { getCategoryIcon, getCategoryLabel } from "@/lib/category-meta";
import { cn } from "@/lib/utils";

type CategoryStoriesBarProps = {
  selected: string | null;
  onSelect: (categoryId: string | null) => void;
};

export function CategoryStoriesBar({ selected, onSelect }: CategoryStoriesBarProps) {
  const locale = useLocale();
  const { data: categories = [], isLoading } = useCategories();

  return (
    <div className="flex items-start gap-3.5 overflow-x-auto px-1 pt-1 pb-2 scrollbar-none">
      {/* First Story: Planoka Reels / Discover */}
      <Link
        href={`/${locale}/search/discover`}
        className="group flex w-[68px] shrink-0 flex-col items-center gap-1.5"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-bg-surface)] transition-transform group-hover:scale-105 group-active:scale-95">
          <Clapperboard className="h-6 w-6 text-[var(--color-text-primary)]" />
        </div>
        <span className="max-w-full truncate text-[11px] font-semibold text-[var(--color-text-primary)]">
          Reels
        </span>
      </Link>

      {/* All Plans circle */}
      <button
        type="button"
        onClick={() => onSelect(null)}
        className="group flex w-[68px] shrink-0 cursor-pointer flex-col items-center gap-1.5"
      >
        <div
          className={cn(
            "flex h-16 w-16 items-center justify-center rounded-full border transition-all group-hover:scale-105 group-active:scale-95",
            selected === null
              ? "border-[var(--color-text-primary)] bg-[var(--color-text-primary)] text-[var(--color-bg-card)] shadow-sm"
              : "border-[var(--color-border)] bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)]"
          )}
        >
          <LayoutGrid className="h-6 w-6" />
        </div>
        <span
          className={cn(
            "max-w-full truncate text-[11px]",
            selected === null
              ? "font-bold text-[var(--color-text-primary)]"
              : "font-medium text-[var(--color-text-secondary)]"
          )}
        >
          {locale === "en" ? "All" : "Tous"}
        </span>
      </button>

      {/* Category Story Circles */}
      {isLoading
        ? Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex w-[68px] shrink-0 flex-col items-center gap-1.5">
              <div className="h-16 w-16 animate-pulse rounded-full bg-[var(--color-border)]" />
              <div className="h-2.5 w-12 animate-pulse rounded bg-[var(--color-border)]" />
            </div>
          ))
        : categories.map((cat) => {
            const Icon = getCategoryIcon(cat.slug);
            const isSelected = selected === cat.id || selected === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelect(isSelected ? null : cat.id)}
                className="group flex w-[68px] shrink-0 cursor-pointer flex-col items-center gap-1.5"
              >
                <div
                  className={cn(
                    "flex h-16 w-16 items-center justify-center rounded-full p-[2.5px] transition-transform group-hover:scale-105 group-active:scale-95",
                    isSelected
                      ? "shadow-md"
                      : "bg-gradient-to-tr from-[var(--color-border)] to-[var(--color-border-strong)]"
                  )}
                  style={
                    isSelected
                      ? {
                          background: `linear-gradient(135deg, ${cat.couleur}, var(--color-primary))`,
                        }
                      : undefined
                  }
                >
                  <div
                    className="flex h-full w-full items-center justify-center rounded-full border-2 border-[var(--color-bg-card)] transition-colors"
                    style={{
                      backgroundColor: isSelected ? cat.couleur : `${cat.couleur}18`,
                      color: isSelected ? "#FFFFFF" : cat.couleur,
                    }}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                </div>
                <span
                  className={cn(
                    "max-w-full truncate text-[11px]",
                    isSelected
                      ? "font-bold text-[var(--color-text-primary)]"
                      : "font-medium text-[var(--color-text-secondary)]"
                  )}
                >
                  {getCategoryLabel(cat, locale)}
                </span>
              </button>
            );
          })}
    </div>
  );
}
