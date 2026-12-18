import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/api";
import type { CreatePlanInput } from "@/hooks/useCreatePlan";

export interface PendingPlanEntry {
  input: CreatePlanInput;
  errorMessage: string;
  runner: (input: CreatePlanInput) => Promise<unknown>;
}

let pendingEntry: PendingPlanEntry | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((cb) => cb());
}

export function getPendingPlanSubmission(): PendingPlanEntry | null {
  return pendingEntry;
}

export function clearPendingPlanSubmission(): void {
  if (!pendingEntry) return;
  pendingEntry = null;
  notify();
}

export function subscribePendingPlan(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function executePlanSubmissionWithToast(
  input: CreatePlanInput,
  runner: (payload: CreatePlanInput) => Promise<unknown>
): void {
  clearPendingPlanSubmission();

  const toastId = toast.loading("Publication du plan… 0%", {
    position: "top-center",
  });

  void runner({
    ...input,
    onProgress: (percent, stage) => {
      toast.loading(
        stage === "uploading"
          ? `Envoi des médias… ${percent}%`
          : "Finalisation du plan… 100%",
        { id: toastId, position: "top-center" }
      );
    },
  })
    .then(() => {
      clearPendingPlanSubmission();
      toast.dismiss(toastId);
      toast.success("Plan posté avec succès !", {
        position: "top-center",
        duration: 5000,
      });
    })
    .catch((err) => {
      const errorMessage = getApiErrorMessage(
        err,
        "Erreur lors de la publication du plan."
      );
      pendingEntry = { input, errorMessage, runner };
      notify();
      toast.dismiss(toastId);
      toast.error(errorMessage, {
        position: "top-center",
        duration: 10000,
        action: {
          label: "Réessayer",
          onClick: () => {
            retryPendingPlanSubmission();
          },
        },
      });
    });
}

export function retryPendingPlanSubmission(): void {
  if (!pendingEntry) return;
  const { input, runner } = pendingEntry;
  executePlanSubmissionWithToast(input, runner);
}
