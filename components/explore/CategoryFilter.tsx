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
    <div className={cn("no-scrollbar flex gap-1.5 overflow-x-auto px-3 py-2", className)}>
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
                "interactive flex min-h-8 shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium backdrop-blur-md transition-colors",
                isActive
                  ? "bg-[var(--color-primary)]/90 text-white shadow-sm"
                  : "bg-black/30 text-white/90 hover:bg-black/45"
              )}
            >
              {Icon && <Icon size={12} />}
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
              "interactive flex min-h-8 shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium backdrop-blur-md transition-colors",
              isActive
                ? "text-white shadow-sm"
                : "bg-[var(--color-bg-card)]/90 text-[var(--color-text-secondary)] shadow-xs hover:text-[var(--color-primary)]"
            )}
            style={{
              backgroundColor: isActive ? cat.color : undefined,
            }}
          >
            {Icon && <Icon size={12} />}
            {cat.label}
          </button>
        );
      })}
    </div>
  );
}
