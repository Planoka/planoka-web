"use client";

import { useSyncExternalStore } from "react";
import { AlertCircle, RotateCw, X } from "lucide-react";
import {
  clearPendingPlanSubmission,
  getPendingPlanSubmission,
  retryPendingPlanSubmission,
  subscribePendingPlan,
} from "@/lib/pending-plan-retry";

export function PendingPlanRetryBanner() {
  const pending = useSyncExternalStore(
    subscribePendingPlan,
    getPendingPlanSubmission,
    () => null
  );

  if (!pending) return null;

  return (
    <div
      role="alert"
      className="mx-auto mt-3 flex max-w-2xl items-center justify-between gap-3 rounded-2xl border border-[var(--color-danger)]/30 bg-[var(--color-bg-card)] px-4 py-3 shadow-sm"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0 text-[var(--color-danger)]" />
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-[var(--color-text-primary)]">
            Échec de publication : « {pending.input.titre} »
          </p>
          <p className="truncate text-[11px] text-[var(--color-text-secondary)]">
            {pending.errorMessage}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => retryPendingPlanSubmission()}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
        >
          <RotateCw className="h-3.5 w-3.5" />
          Réessayer
        </button>
        <button
          type="button"
          onClick={() => clearPendingPlanSubmission()}
          aria-label="Fermer"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-tertiary)] hover:bg-[var(--color-bg-surface)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
