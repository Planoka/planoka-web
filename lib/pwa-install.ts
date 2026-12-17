export const PWA_INSTALL_EVENT = "planoka:install-pwa";
export const PWA_INSTALL_STATE_EVENT = "planoka:pwa-install-state";
export const PWA_PROMPT_READY_EVENT = "planoka:pwa-prompt-ready";

export type PwaInstallState = "idle" | "installing" | "success";
export type PwaInstallOutcome = "accepted" | "dismissed" | "unavailable";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let listenersBound = false;

export function initPwaInstallListener() {
  if (typeof window === "undefined" || listenersBound) return;
  listenersBound = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    window.dispatchEvent(new Event(PWA_PROMPT_READY_EVENT));
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    setPwaInstallState("success");
  });
}

if (typeof window !== "undefined") {
  initPwaInstallListener();
}

export function getDeferredPwaPrompt(): BeforeInstallPromptEvent | null {
  return deferredPrompt;
}

export function setPwaInstallState(state: PwaInstallState) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<PwaInstallState>(PWA_INSTALL_STATE_EVENT, { detail: state }));
  }
}

export async function triggerPwaInstall(): Promise<PwaInstallOutcome> {
  if (typeof window === "undefined") return "unavailable";
  initPwaInstallListener();

  const promptEvent = deferredPrompt;
  if (!promptEvent) {
    return "unavailable";
  }

  deferredPrompt = null;
  setPwaInstallState("installing");

  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === "accepted") {
      setPwaInstallState("success");
      return "accepted";
    }
    setPwaInstallState("idle");
    return "dismissed";
  } catch (error) {
    setPwaInstallState("idle");
    console.error("[PWA] Install prompt failed:", error);
    return "unavailable";
  }
}

export function requestPwaInstall() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PWA_INSTALL_EVENT));
  }
}
