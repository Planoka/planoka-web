"use client";

import { useEffect } from "react";

const SERVICE_WORKER_VERSION = "v2";
const VERSION_STORAGE_KEY = "planoka:service-worker-version";
const CACHE_PREFIX = "planoka-";
const SERVICE_WORKER_SCOPE = "/";

function isPlanokaRootRegistration(registration: ServiceWorkerRegistration): boolean {
  const worker = registration.active ?? registration.waiting ?? registration.installing;
  if (!worker) return false;

  try {
    const scriptUrl = new URL(worker.scriptURL);
    return (
      registration.scope === new URL(SERVICE_WORKER_SCOPE, window.location.origin).href &&
      scriptUrl.origin === window.location.origin &&
      scriptUrl.pathname === "/sw.js"
    );
  } catch {
    return false;
  }
}

async function clearPreviousWorkerState(): Promise<void> {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    registrations
      .filter(isPlanokaRootRegistration)
      .map((registration) => registration.unregister()),
  );

  if ("caches" in window) {
    const cacheNames = await window.caches.keys();
    await Promise.all(
      cacheNames
        .filter((name) => name.startsWith(CACHE_PREFIX))
        .map((name) => window.caches.delete(name)),
    );
  }
}

function reloadAfterControllerUpdate(previousController: ServiceWorker | null): () => void {
  if (!previousController) return () => undefined;

  let reloaded = false;
  const onControllerChange = () => {
    const controller = navigator.serviceWorker.controller;
    if (!controller || controller === previousController || reloaded) return;

    reloaded = true;
    navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    window.location.reload();
  };

  navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
  onControllerChange();

  return () => navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
}

/** Enregistre le Service Worker /sw.js côté client au chargement de la page. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    let removeControllerListener: () => void = () => undefined;

    const registerSw = async () => {
      const previousController = navigator.serviceWorker.controller;
      let versionChanged = false;

      try {
        versionChanged = window.localStorage.getItem(VERSION_STORAGE_KEY) !== SERVICE_WORKER_VERSION;
      } catch (error) {
        console.warn("[PWA] Could not read the stored worker version:", error);
      }

      if (versionChanged) {
        removeControllerListener = reloadAfterControllerUpdate(previousController);
        let previousStateCleared = false;
        try {
          await clearPreviousWorkerState();
          previousStateCleared = true;
        } catch (error) {
          console.error("[PWA] Could not clear the previous worker state:", error);
        }
        if (previousStateCleared) {
          try {
            window.localStorage.setItem(VERSION_STORAGE_KEY, SERVICE_WORKER_VERSION);
          } catch (error) {
            console.warn("[PWA] Could not store the worker version:", error);
          }
        }
      }

      try {
        const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await registration.update();
      } catch (error) {
        removeControllerListener();
        console.error("[PWA] Service Worker registration error:", error);
      }
    };

    if (document.readyState === "complete") {
      void registerSw();
    } else {
      window.addEventListener("load", registerSw, { once: true });
    }

    return () => {
      window.removeEventListener("load", registerSw);
      removeControllerListener();
    };
  }, []);

  return null;
}
