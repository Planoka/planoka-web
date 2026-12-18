"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { ChevronLeft, LayoutGrid, RotateCw, Tag } from "lucide-react";
import { useCategories } from "@/hooks/useCategories";
import { getCategoryIcon, getCategoryLabel } from "@/lib/category-meta";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

type CategoryStoriesBarProps = {
  selected: string | null;
  onSelect: (categoryId: string | null) => void;
};

export function CategoryStoriesBar({ selected, onSelect }: CategoryStoriesBarProps) {
  const locale = useLocale();
  const t = useTranslations("feed");
  const { data: categories = [], isLoading, isError, refetch } = useCategories();
  const listRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);

  const updateScrollState = useCallback(() => {
    const list = listRef.current;
    setCanScrollLeft(Boolean(list && list.scrollLeft > 2));
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    updateScrollState();
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(list);
    list.addEventListener("scroll", updateScrollState, { passive: true });
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", updateScrollState);
    };
  }, [categories.length, updateScrollState]);

  const scrollPrev = () => {
    const list = listRef.current;
    if (!list) return;
    list.scrollBy({
      left: -Math.max(160, list.clientWidth * 0.75),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };

  return (
    <div className="relative min-w-0">
      {isLoading && categories.length === 0 ? (
        <div className="flex items-start gap-3 overflow-hidden px-1 py-1" aria-label={t("categoriesLoading")} role="status">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex w-16 shrink-0 flex-col items-center gap-1.5">
              <div className="h-14 w-14 animate-pulse rounded-full bg-[var(--color-border)]" />
              <div className="h-3 w-12 animate-pulse rounded bg-[var(--color-border)]" />
            </div>
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div
          className="flex min-h-16 items-center justify-center gap-3 px-3 text-center text-sm text-[var(--color-text-secondary)]"
          role={isError ? "alert" : "status"}
        >
          <Tag className="h-5 w-5 shrink-0 text-[var(--color-text-tertiary)]" aria-hidden="true" />
          <span>{isError ? t("categoriesLoadError") : t("categoriesEmpty")}</span>
          {isError && (
            <button
              type="button"
              onClick={() => void refetch()}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-[var(--color-border)] px-3 font-semibold text-[var(--color-primary)] hover:bg-[var(--color-bg-surface)]"
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              {t("retry")}
            </button>
          )}
        </div>
      ) : (
        <>
          <div
            ref={listRef}
            className="flex items-start gap-3 overflow-x-auto px-1 py-1 scrollbar-none"
          >
            <button
              type="button"
              onClick={() => onSelect(null)}
              aria-pressed={selected === null}
              className="group flex w-16 shrink-0 flex-col items-center gap-1.5"
            >
              <div
                className={cn(
                  "flex h-14 w-14 items-center justify-center rounded-full border transition-colors",
                  selected === null
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                    : "border-[var(--color-border)] bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] group-hover:border-[var(--color-primary)]",
                )}
              >
                <LayoutGrid className="h-[var(--size-icon)] w-[var(--size-icon)]" aria-hidden="true" />
              </div>
              <span className="max-w-full truncate text-xs text-[var(--color-text-secondary)]">
                {t("allCategories")}
              </span>
            </button>

            {categories.map((category) => {
              const Icon = getCategoryIcon(category.slug);
              const isSelected = selected === category.id || selected === category.slug;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => onSelect(isSelected ? null : category.id)}
                  aria-pressed={isSelected}
                  className="group flex w-16 shrink-0 flex-col items-center gap-1.5"
                >
                  <div
                    className={cn(
                      "flex h-14 w-14 items-center justify-center rounded-full border transition-colors",
                      isSelected
                        ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                        : "border-[var(--color-border)] bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] group-hover:border-[var(--color-primary)]",
                    )}
                  >
                    <Icon className="h-[var(--size-icon)] w-[var(--size-icon)]" aria-hidden="true" />
                  </div>
                  <span
                    className={cn(
                      "max-w-full truncate text-xs",
                      isSelected
                        ? "font-semibold text-[var(--color-text-primary)]"
                        : "text-[var(--color-text-secondary)]",
                    )}
                  >
                    {getCategoryLabel(category, locale)}
                  </span>
                </button>
              );
            })}
          </div>
          {canScrollLeft && (
            <button
              type="button"
              onClick={scrollPrev}
              aria-label="Catégories précédentes"
              className="absolute left-0 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-bg-card)] text-[var(--color-text-primary)] shadow-sm transition-colors hover:bg-[var(--color-bg-surface)] md:flex"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          {isError && categories.length > 0 && (
            <span className="sr-only" role="status">
              {t("categoriesRefreshFailed")}
            </span>
          )}
        </>
      )}
    </div>
  );
}
