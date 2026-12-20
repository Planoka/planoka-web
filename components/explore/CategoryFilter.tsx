"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCategories } from "@/hooks/useCategories";
import { getCategoryIcon, getCategoryLabel } from "@/lib/category-meta";
import { cn } from "@/lib/utils";

interface CategoryFilterProps {
  selected: string;
  onSelect: (id: string) => void;
  variant?: "solid" | "glass";
  className?: string;
}

export function CategoryFilter({
  selected,
  onSelect,
  variant = "solid",
  className,
}: CategoryFilterProps) {
  const t = useTranslations("explore");
  const locale = useLocale();
  const { data: categories = [] } = useCategories();

  const items = [
    { id: "all", slug: "all", label: t("all"), color: "#E8610A", Icon: null },
    ...categories.map((cat) => ({
      id: cat.id,
      slug: cat.slug,
      label: getCategoryLabel(cat, locale),
      color: cat.couleur,
      Icon: getCategoryIcon(cat.slug),
    })),
  ];

  return (
    <div className={cn("no-scrollbar flex gap-2 overflow-x-auto px-4 py-3", className)}>
      {items.map((cat) => {
        const isActive = selected === cat.id;
        const Icon = cat.Icon;

        if (variant === "glass") {
          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelect(cat.id)}
              className={cn(
                "interactive flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold backdrop-blur-md md:min-h-0",
                isActive
                  ? "bg-[var(--color-primary)] text-white shadow-lg"
                  : "bg-white/15 text-white hover:bg-white/25"
              )}
            >
              {Icon && <Icon size={14} />}
              {cat.label}
            </button>
          );
        }

        return (
          <button
            key={cat.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(cat.id)}
            className={cn(
              "interactive flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold md:min-h-0",
              isActive
                ? "border-transparent text-white shadow-sm"
                : "border-[var(--color-border)] bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] hover:border-[var(--color-primary)]/30 hover:text-[var(--color-primary)]"
            )}
            style={{
              backgroundColor: isActive ? cat.color : undefined,
            }}
          >
            {Icon && <Icon size={14} />}
            {cat.label}
          </button>
        );
      })}
    </div>
  );
}
