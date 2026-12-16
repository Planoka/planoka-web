"use client";

import { useTranslations } from "next-intl";
import { Compass, MapPin, TrendingUp, SlidersHorizontal } from "lucide-react";

export function StepWelcome() {
  const t = useTranslations("onboarding");

  return (
    <div>
      <div className="mb-8 text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-[var(--color-primary-light)]">
          <Compass className="h-7 w-7 text-[var(--color-primary)]" />
        </div>

        <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
          {t("welcome")}
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-base leading-relaxed text-[var(--color-text-secondary)]">
          {t("welcomeDesc")}
        </p>
      </div>

      <div className="space-y-3">
        {[
          { icon: Compass, textKey: "welcomeFeatures.explore" },
          { icon: SlidersHorizontal, textKey: "welcomeFeatures.recommendations" },
          { icon: MapPin, textKey: "welcomeFeatures.local" },
          { icon: TrendingUp, textKey: "welcomeFeatures.boost" },
        ].map((item) => (
          <div
            key={item.textKey}
            className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-card)] p-3"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[var(--color-bg-surface)] text-[var(--color-primary)]">
              <item.icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-sm font-medium text-[var(--color-text-primary)]">
              {t(item.textKey)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
