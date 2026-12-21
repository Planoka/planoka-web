import type { QueryClient } from "@tanstack/react-query";
import { del } from "idb-keyval";
import { RQ_IDB_CACHE_KEY } from "@/components/providers/QueryProvider";
import { useStore } from "@/store/useStore";

const SENSITIVE_LOCAL_KEYS = [
  "planoka-storage",
  "planoka:search:recent",
  "planoka-onboarding",
];

const SENSITIVE_SESSION_KEYS = [
  "planoka_feed_session_id",
  "planoka_reels_session_id",
  "planoka_reels_window_v1",
];

export async function clearAllClientCaches(queryClient?: QueryClient): Promise<void> {
  try {
    queryClient?.clear();
  } catch {
    // Ignore query cache clear errors
  }

  try {
    if (typeof window !== "undefined") {
      await del(RQ_IDB_CACHE_KEY);
    }
  } catch {
    // Ignore IndexedDB clear errors
  }

  try {
    const store = useStore.getState();
    store.setCurrentUser(null);
    store.clearFavorites();
    store.resetFeedFilters();
  } catch {
    // Ignore store reset errors
  }

  if (typeof window !== "undefined") {
    try {
      for (const key of SENSITIVE_LOCAL_KEYS) {
        window.localStorage.removeItem(key);
      }
      for (const key of SENSITIVE_SESSION_KEYS) {
        window.sessionStorage.removeItem(key);
      }
    } catch {
      // Ignore storage access errors
    }

    try {
      if ("caches" in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((key) => window.caches.delete(key)));
      }
    } catch {
      // Ignore CacheStorage errors
    }

    try {
      if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: "CLEAR_CACHES" });
      }
    } catch {
      // Ignore SW message errors
    }
  }
}
