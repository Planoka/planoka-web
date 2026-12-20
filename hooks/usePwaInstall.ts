"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getDeferredPwaPrompt,
  initPwaInstallListener,
  PWA_INSTALL_EVENT,
  PWA_INSTALL_STATE_EVENT,
  PWA_PROMPT_READY_EVENT,
  setPwaInstallState,
  triggerPwaInstall,
  type PwaInstallState,
} from "@/lib/pwa-install";
import { notify } from "@/lib/notify";

export type PwaPlatform =
  | "ios-safari"
  | "ios-other"
  | "in-app"
  | "android"
  | "desktop"
  | "unsupported";

export type PwaInstallModalMode = "ios" | "in-app" | "browser-menu" | null;

const DISMISS_UNTIL_KEY = "planoka_pwa_dismiss_until_v2";
const ENGAGED_KEY = "planoka_pwa_engaged_v1";
const VISIT_COUNT_KEY = "planoka_pwa_visits_v1";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function detectPwaEnvironment(): {
  platform: PwaPlatform;
  inAppName: string | null;
} {
  if (typeof navigator === "undefined") {
    return { platform: "unsupported", inAppName: null };
  }

  const ua = navigator.userAgent || "";
  const lower = ua.toLowerCase();

  // In-app webviews
  const inAppRules: [RegExp, string][] = [
    [/instagram/i, "Instagram"],
    [/fban|fbav|fb_iab/i, "Facebook"],
    [/whatsapp/i, "WhatsApp"],
    [/tiktok|bytedance|musical_ly/i, "TikTok"],
    [/messenger|orca-android/i, "Messenger"],
    [/snapchat/i, "Snapchat"],
    [/linkedinapp/i, "LinkedIn"],
  ];
  for (const [regex, name] of inAppRules) {
    if (regex.test(ua)) {
      return { platform: "in-app", inAppName: name };
    }
  }

  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIos) {
    const isOtherIosBrowser = /crios|fxios|edgios|opios|duckduckgo/i.test(lower);
    return {
      platform: isOtherIosBrowser ? "ios-other" : "ios-safari",
      inAppName: null,
    };
  }

  if (/android/i.test(ua)) {
    return { platform: "android", inAppName: null };
  }

  if (typeof window !== "undefined" && "BeforeInstallPromptEvent" in window) {
    return { platform: "desktop", inAppName: null };
  }

  if (/macintosh|windows|linux/i.test(ua)) {
    return { platform: "desktop", inAppName: null };
  }

  return { platform: "unsupported", inAppName: null };
}

function readIsInstalled(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function readDismissed(): boolean {
  if (typeof window === "undefined") return false;
  const raw = localStorage.getItem(DISMISS_UNTIL_KEY);
  if (!raw) return false;
  const until = Number(raw);
  return Number.isFinite(until) && Date.now() < until;
}

export function usePwaInstall() {
  const [isInstalled, setIsInstalled] = useState(false);
  const [canPromptNatively, setCanPromptNatively] = useState(false);
  const [installState, setInstallState] = useState<PwaInstallState>("idle");
  const [platform, setPlatform] = useState<PwaPlatform>("desktop");
  const [inAppName, setInAppName] = useState<string | null>(null);
  const [engaged, setEngaged] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [modalMode, setModalMode] = useState<PwaInstallModalMode>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    initPwaInstallListener();

    const env = detectPwaEnvironment();
    const visits = Number(localStorage.getItem(VISIT_COUNT_KEY) || "0") + 1;
    localStorage.setItem(VISIT_COUNT_KEY, String(visits));
    const alreadyEngaged = visits >= 2 || localStorage.getItem(ENGAGED_KEY) === "true";

    queueMicrotask(() => {
      setPlatform(env.platform);
      setInAppName(env.inAppName);
      setIsInstalled(readIsInstalled());
      setCanPromptNatively(Boolean(getDeferredPwaPrompt()));
      setDismissed(readDismissed());
      setEngaged(alreadyEngaged);
    });

    const markEngaged = () => {
      localStorage.setItem(ENGAGED_KEY, "true");
      setEngaged(true);
    };

    const handlePromptReady = () => {
      setCanPromptNatively(true);
    };

    const handleStateChange = (event: Event) => {
      const detail = (event as CustomEvent<PwaInstallState>).detail;
      setInstallState(detail);
      if (detail === "success") {
        setIsInstalled(true);
        setModalMode(null);
      }
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setCanPromptNatively(false);
      setModalMode(null);
      setPwaInstallState("success");
      notify.success("pwaInstalled");
    };

    window.addEventListener("pointerdown", markEngaged, { once: true, passive: true });
    window.addEventListener(PWA_PROMPT_READY_EVENT, handlePromptReady);
    window.addEventListener(PWA_INSTALL_STATE_EVENT, handleStateChange);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("pointerdown", markEngaged);
      window.removeEventListener(PWA_PROMPT_READY_EVENT, handlePromptReady);
      window.removeEventListener(PWA_INSTALL_STATE_EVENT, handleStateChange);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (isInstalled) return;
    if (canPromptNatively || getDeferredPwaPrompt()) {
      const outcome = await triggerPwaInstall();
      setCanPromptNatively(Boolean(getDeferredPwaPrompt()));
      if (outcome !== "unavailable") {
        return;
      }
    }

    if (platform === "in-app") {
      setModalMode("in-app");
    } else if (platform === "ios-safari" || platform === "ios-other") {
      setModalMode("ios");
    } else {
      setModalMode("browser-menu");
    }
  }, [canPromptNatively, isInstalled, platform]);

  useEffect(() => {
    const onGlobalInstallRequest = () => {
      void install();
    };
    window.addEventListener(PWA_INSTALL_EVENT, onGlobalInstallRequest);
    return () => window.removeEventListener(PWA_INSTALL_EVENT, onGlobalInstallRequest);
  }, [install]);

  const dismissBanner = useCallback(() => {
    localStorage.setItem(DISMISS_UNTIL_KEY, String(Date.now() + THIRTY_DAYS_MS));
    setDismissed(true);
  }, []);

  return {
    isInstalled,
    platform,
    inAppName,
    canPromptNatively,
    installState,
    engaged,
    dismissed,
    modalMode,
    setModalMode,
    install,
    dismissBanner,
  };
}
