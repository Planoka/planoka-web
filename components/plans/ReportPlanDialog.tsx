"use client";

import { useState } from "react";
import { Flag, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useReportPlan } from "@/hooks/usePlans";
import { getApiErrorMessage } from "@/lib/api";
import type { ReportReason } from "@/types";
import { cn } from "@/lib/utils";

const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: "CONTENU_INAPPROPRIE", label: "Contenu inapproprié" },
  { value: "SPAM", label: "Spam ou publicité abusive" },
  { value: "FAUSSE_INFO", label: "Fausse information" },
  { value: "AUTRE", label: "Autre raison" },
];

interface ReportPlanDialogProps {
  planId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReportPlanDialog({ planId, open, onOpenChange }: ReportPlanDialogProps) {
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
      toast.success("Signalement envoyé. Merci pour votre vigilance.");
      setDescription("");
      onOpenChange(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Impossible d'envoyer le signalement."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-[var(--color-danger)]" />
            Signaler ce plan
          </DialogTitle>
          <DialogDescription>
            Indiquez la raison du signalement pour que notre équipe puisse le vérifier.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            {REPORT_REASONS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setRaison(item.value)}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition-all",
                  raison === item.value
                    ? "border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)]"
                    : "border-[var(--color-border)] bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:border-[var(--color-primary)]/40"
                )}
              >
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Précisions complémentaires (optionnel)..."
              className="w-full resize-none rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-3.5 py-2.5 text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)] focus:border-[var(--color-border-strong)]"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={reportPlan.isPending}
              className="bg-[var(--color-danger)] text-white hover:opacity-90"
            >
              {reportPlan.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Envoyer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

