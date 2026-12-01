"use client";

import { useLocale } from "next-intl";
import { motion } from "motion/react";
import { useCategories } from "@/hooks/useCategories";
import { getCategoryIcon, getCategoryLabel } from "@/lib/category-meta";
import { cn } from "@/lib/utils";

type CategoryPillsProps = {
  selected: string | null;
  onSelect: (categoryId: string | null) => void;
};

export function CategoryPills({ selected, onSelect }: CategoryPillsProps) {
  const locale = useLocale();
  const { data: categories = [], isLoading } = useCategories();

  return (
    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
      <button
        onClick={() => onSelect(null)}
        className={cn(
          "flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all",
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
              <motion.button
                key={cat.id}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => onSelect(isSelected ? null : cat.id)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all",
                  isSelected
                    ? "text-white"
                    : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-primary-light)]"
                )}
                style={isSelected ? { backgroundColor: cat.couleur } : undefined}
              >
                <Icon className="h-4 w-4" />
                {getCategoryLabel(cat, locale)}
              </motion.button>
            );
          })}
    </div>
  );
}
