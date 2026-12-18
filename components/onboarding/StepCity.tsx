"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MapPin, Check, Search } from "lucide-react";
import { CAMEROON_CITIES } from "@/lib/constants";
import { cn } from "@/lib/utils";

type StepCityProps = {
  selected: string | null;
  onSelect: (city: string | null) => void;
};

export function StepCity({ selected, onSelect }: StepCityProps) {
  const t = useTranslations("onboarding");
  const [search, setSearch] = useState("");

  const filtered = CAMEROON_CITIES.filter((city) =>
    city.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div>
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--color-primary-light)]">
          <MapPin className="h-6 w-6 text-[var(--color-primary)]" aria-hidden="true" />
        </div>

        <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
          {t("city.title")}
        </h2>
        <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
          {t("city.subtitle")}
        </p>
      </div>

      <div className="relative mx-auto max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-tertiary)]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("city.searchPlaceholder")}
          aria-label={t("city.searchPlaceholder")}
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-card)] py-2.5 pr-4 pl-10 text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)] focus:border-[var(--color-border-strong)]"
        />
      </div>

      <div className="mx-auto mt-3 grid max-h-[40vh] max-w-sm grid-cols-1 gap-2 overflow-y-auto pr-1 scrollbar-none">
        {filtered.map((city) => (
          <button
            key={city}
            type="button"
            onClick={() => onSelect(city)}
            aria-pressed={selected === city}
            className={cn(
              "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors sm:px-4 sm:py-3",
              selected === city
                ? "border-transparent bg-[var(--color-primary-light)]"
                : "border-[var(--color-border)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-surface)]",
            )}
          >
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-md sm:h-10 sm:w-10",
                selected === city
                  ? "bg-[var(--color-primary)] text-white"
                  : "bg-[var(--color-bg-surface)] text-[var(--color-text-tertiary)]",
              )}
            >
              {selected === city ? (
                <Check className="h-4 w-4 sm:h-5 sm:w-5" />
              ) : (
                <MapPin className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              )}
            </div>
            <span className="text-sm font-medium text-[var(--color-text-primary)]">{city}</span>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="py-8 text-center text-sm text-[var(--color-text-tertiary)]">
            {t("city.noResults")}
          </p>
        )}
      </div>
    </div>
  );
}
