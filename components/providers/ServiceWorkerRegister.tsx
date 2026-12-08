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

    const registerSw = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch((error) => {
          console.error("[PWA] Service Worker registration error:", error);
        });
    };

    if (document.readyState === "complete") {
      registerSw();
    } else {
      window.addEventListener("load", registerSw, { once: true });
    }

    return () => {
      window.removeEventListener("load", registerSw);
    };
  }, []);

  return null;
}
