import { notify as notifyToast, resolveToastMessage } from "@/lib/notify";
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

  const toastId = notifyToast.loading("planPublishingProgress", {
    params: { progress: 0 },
  });

  void runner({
    ...input,
    onProgress: (percent, stage) => {
      notifyToast.loading("planPublishingProgress", {
        id: toastId,
        params: { progress: stage === "uploading" ? percent : 100 },
      });
    },
  })
    .then(() => {
      clearPendingPlanSubmission();
      notifyToast.dismiss(toastId);
      notifyToast.success("planPublished", {
        duration: 5000,
      });
    })
    .catch((err) => {
      const errorMessage = getApiErrorMessage(
        err,
        resolveToastMessage("planPublishFailed")
      );
      pendingEntry = { input, errorMessage, runner };
      notify();
      notifyToast.dismiss(toastId);
      notifyToast.errorMessage(errorMessage, {
        duration: 10000,
        action: {
          label: "↺",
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
