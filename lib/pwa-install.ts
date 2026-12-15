export const PWA_INSTALL_EVENT = "planoka:install-pwa";

export function requestPwaInstall() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PWA_INSTALL_EVENT));
  }
}
