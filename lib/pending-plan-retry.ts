import { getApiErrorMessage } from "@/lib/api";
import { notify as notifyToast, resolveToastMessage } from "@/lib/notify";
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

function getLocalePrefix(): string {
  if (typeof window === "undefined") return "fr";
  const seg = window.location.pathname.split("/")[1];
  return seg === "en" || seg === "fr" ? seg : "fr";
}

function navigateToPath(path: string) {
  if (typeof window !== "undefined") {
    window.location.assign(path);
  }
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

  const initialProgress = input.uploadBatch?.hasItems
    ? input.uploadBatch.getCurrentProgress()
    : 0;
  const toastId = notifyToast.loading("planPublishingProgress", {
    params: { progress: Math.round(initialProgress) },
  });

  void runner({
    ...input,
    onProgress: (percent, stage) => {
      notifyToast.loading("planPublishingProgress", {
        id: toastId,
        params: { progress: stage === "uploading" ? Math.round(percent) : 100 },
      });
    },
  })
    .then((result) => {
      clearPendingPlanSubmission();
      notifyToast.dismiss(toastId);

      const created = (result ?? {}) as { id?: string; status?: string };
      const locale = getLocalePrefix();

      if (created.status?.toUpperCase() === "ACTIVE" && created.id) {
        const planId = created.id;
        notifyToast.success("planPublishedActive", {
          duration: 5000,
          action: {
            label: resolveToastMessage("viewAction"),
            onClick: () => navigateToPath(`/${locale}/plans/${planId}`),
          },
        });
      } else {
        notifyToast.success("planPublishedPending", {
          duration: 6000,
          action: {
            label: resolveToastMessage("viewMyPlansAction"),
            onClick: () => navigateToPath(`/${locale}/profile`),
          },
        });
      }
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
          label: resolveToastMessage("retryAction"),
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
