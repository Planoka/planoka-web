"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { useTranslations } from "next-intl";
import { notify, resolveToastMessage } from "@/lib/notify";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { useReportPlan } from "@/hooks/usePlans";
import { getApiErrorMessage } from "@/lib/api";
import type { ReportReason } from "@/types";
import { cn } from "@/lib/utils";

const REPORT_REASONS: ReportReason[] = [
  "CONTENU_INAPPROPRIE",
  "SPAM",
  "FAUSSE_INFO",
  "AUTRE",
];

interface ReportPlanDialogProps {
  planId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReportPlanDialog({ planId, open, onOpenChange }: ReportPlanDialogProps) {
  const t = useTranslations("report");
  const [raison, setRaison] = useState<ReportReason>("CONTENU_INAPPROPRIE");
  const [description, setDescription] = useState("");
  const reportPlan = useReportPlan();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await reportPlan.mutateAsync({
        id: planId,
        raison,
        description: description.trim() || undefined,
      });
      notify.success("reportSent");
      setDescription("");
      onOpenChange(false);
    } catch (err) {
      notify.errorMessage(getApiErrorMessage(err, resolveToastMessage("reportFailed")));
    }
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="sm:max-w-md">
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-[var(--color-danger)]" aria-hidden="true" />
            {t("title")}
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription>{t("description")}</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            {REPORT_REASONS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={raison === value}
                onClick={() => setRaison(value)}
                className={cn(
                  "interactive flex min-h-11 w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-medium",
                  raison === value
                    ? "bg-[var(--color-primary-light)] text-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/40"
                    : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                )}
              >
                <span>{t(`reasons.${value}`)}</span>
              </button>
            ))}
          </div>

          <div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder={t("placeholder")}
              className="w-full resize-none rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-3.5 py-2.5 text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)] focus:border-[var(--color-border-strong)]"
            />
          </div>

          <ResponsiveDialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              loading={reportPlan.isPending}
              className="bg-[var(--color-danger)] text-white hover:bg-[var(--color-danger)]/90"
            >
              {t("submit")}
            </Button>
          </ResponsiveDialogFooter>
        </form>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
