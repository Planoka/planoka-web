"use client";

import { useLocale, useTranslations } from "next-intl";
import { Heart, RotateCw, Tag } from "lucide-react";
import { useCategories } from "@/hooks/useCategories";
import { getCategoryIcon, getCategoryLabel } from "@/lib/category-meta";
import { cn } from "@/lib/utils";

type StepCategoriesProps = {
  selected: string[];
  onSelect: (categories: string[]) => void;
};

export function StepCategories({ selected, onSelect }: StepCategoriesProps) {
  const t = useTranslations("onboarding");
  const locale = useLocale();
  const { data: categories = [], isLoading, isError, refetch } = useCategories();

  const toggle = (catId: string) => {
    if (selected.includes(catId)) {
      onSelect(selected.filter((id) => id !== catId));
    } else if (selected.length < 8) {
      onSelect([...selected, catId]);
    }
  };

  return (
    <div>
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--color-primary-light)]">
          <Heart className="h-6 w-6 text-[var(--color-primary)]" aria-hidden="true" />
        </div>

        <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
          {t("step1")}
        </h2>
        <p className="mt-2 text-base text-[var(--color-text-secondary)] leading-relaxed">
          {t("minCategories")} · {t("maxCategories")}
        </p>
      </div>

      {isLoading && categories.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--color-text-secondary)]" role="status">
          {t("categoriesLoading")}
        </p>
      ) : categories.length === 0 ? (
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-card)] p-5 text-center">
          <Tag className="mx-auto mb-2 h-6 w-6 text-[var(--color-text-tertiary)]" aria-hidden="true" />
          <p
            className="text-sm text-[var(--color-text-secondary)]"
            role={isError ? "alert" : undefined}
          >
            {isError ? t("categoriesLoadError") : t("categoriesEmpty")}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 inline-flex items-center gap-2 rounded-md border border-[var(--color-border)] px-3 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" />
            {t("retry")}
          </button>
        </div>
      ) : (
      <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {categories.map((cat) => {
          const Icon = getCategoryIcon(cat.slug);
          const isSelected = selected.includes(cat.id);
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => toggle(cat.id)}
              aria-pressed={isSelected}
              className={cn(
                "relative flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center transition-colors",
                isSelected
                  ? "border-transparent bg-[var(--color-primary-light)] text-[var(--color-text-primary)]"
                  : "border-[var(--color-border)] bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)]",
              )}
            >
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-md",
                  isSelected
                    ? "bg-[var(--color-bg-card)] text-[var(--color-primary)]"
                    : "bg-[var(--color-bg-surface)]",
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium">{getCategoryLabel(cat, locale)}</span>
              {isSelected && (
                <span
                  className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-primary)] text-[10px] font-bold text-white"
                >
                  {selected.indexOf(cat.id) + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-5 text-center">
        <p className="text-sm font-medium text-[var(--color-text-primary)]">
          {t("selectedCategories", { count: selected.length })}
        </p>
        {selected.length < 3 && (
          <p className="mt-1 text-xs text-[var(--color-text-tertiary)]">
            {t("selectAtLeastThree")}
          </p>
        )}
      </div>
      </>
      )}
    </div>
  );
}
