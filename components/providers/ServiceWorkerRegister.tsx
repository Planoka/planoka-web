"use client";

import { useEffect } from "react";

/** Enregistre le Service Worker /sw.js en production et met à jour silencieusement en arrière-plan. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      process.env.NODE_ENV !== "production"
    ) {
      return;
    }

    let registrationRef: ServiceWorkerRegistration | null = null;

    const registerSw = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((registration) => {
          registrationRef = registration;
        })
        .catch((error) => {
          console.error("[PWA] Service Worker registration error:", error);
        });
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        registrationRef?.update().catch(() => {});
      }
    };

    if (document.readyState === "complete") {
      registerSw();
    } else {
      window.addEventListener("load", registerSw, { once: true });
    }
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("load", registerSw);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  return null;
}
