"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Wallet, TrendingDown, TrendingUp, Check } from "lucide-react";
import { cn } from "@/lib/utils";

type StepBudgetProps = {
  onChange: (range: [number, number]) => void;
};

const BUDGET_PRESETS = [
  { key: "economical", icon: TrendingDown, min: 0, max: 5000 },
  { key: "moderate", icon: Wallet, min: 0, max: 20000 },
  { key: "premium", icon: TrendingUp, min: 0, max: 50000 },
  { key: "any", icon: Wallet, min: 0, max: 100000 },
] as const;

export function StepBudget({ onChange }: StepBudgetProps) {
  const t = useTranslations("onboarding");
  const [selectedPreset, setSelectedPreset] = useState<number | null>(2);

  const handlePreset = (index: number, min: number, max: number) => {
    setSelectedPreset(index);
    onChange([min, max]);
  };

  return (
    <div>
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--color-primary-light)]">
          <Wallet className="h-6 w-6 text-[var(--color-primary)]" aria-hidden="true" />
        </div>

        <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
          {t("budget.title")}
        </h2>
        <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
          {t("budget.subtitle")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {BUDGET_PRESETS.map((preset, index) => (
          <button
            key={preset.key}
            type="button"
            aria-pressed={selectedPreset === index}
            onClick={() => handlePreset(index, preset.min, preset.max)}
            className={cn(
              "flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center transition-colors sm:p-4",
              selectedPreset === index
                ? "border-transparent bg-[var(--color-primary-light)]"
                : "border-[var(--color-border)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-surface)]"
            )}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[var(--color-bg-surface)] text-[var(--color-primary)]">
              <preset.icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                {t(`budget.presets.${preset.key}.title`)}
              </h3>
              <p className="mt-0.5 text-[11px] text-[var(--color-text-tertiary)] sm:text-xs">
                {t(`budget.presets.${preset.key}.description`)}
              </p>
            </div>
            {selectedPreset === index && (
              <span className="flex items-center gap-1 text-xs font-medium text-[var(--color-primary)]">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {t("budget.selected")}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="mt-5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-card)] p-3 sm:p-4">
        <p className="text-sm text-[var(--color-text-secondary)]">
          {t("budget.hint")}
        </p>
      </div>
    </div>
  );
}