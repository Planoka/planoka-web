"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

/** Enregistre le Service Worker /sw.js en production et gère la détection de mises à jour. */
export function ServiceWorkerRegister() {
  const t = useTranslations("pwa");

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
        .then((registration) => {
          registration.onupdatefound = () => {
            const installingWorker = registration.installing;
            if (!installingWorker) return;
            installingWorker.onstatechange = () => {
              if (
                installingWorker.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                toast.info(t("updateReady"), {
                  action: {
                    label: t("updateReload"),
                    onClick: () => window.location.reload(),
                  },
                });
              }
            };
          };
        })
        .catch((error) => {
          console.error("[PWA] Service Worker registration error:", error);
        });
    };

    if (document.readyState === "complete") {
      registerSw();
    } else {
      window.addEventListener("load", registerSw, { once: true });
      return () => window.removeEventListener("load", registerSw);
    }
  }, [t]);

  return null;
}

