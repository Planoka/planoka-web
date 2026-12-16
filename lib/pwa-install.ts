export const PWA_INSTALL_EVENT = "planoka:install-pwa";
export const PWA_INSTALL_STATE_EVENT = "planoka:pwa-install-state";

export type PwaInstallState = "idle" | "installing" | "success";

export function setPwaInstallState(state: PwaInstallState) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<PwaInstallState>(PWA_INSTALL_STATE_EVENT, { detail: state }));
  }
}

export function requestPwaInstall() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PWA_INSTALL_EVENT));
  }
}
