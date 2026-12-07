"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "planoka_pwa_dismissed_v1";

export function InstallPwaBanner() {
  const t = useTranslations("pwa");
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    if (localStorage.getItem(DISMISS_KEY) === "true") return;

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    let iosTimer: ReturnType<typeof setTimeout> | undefined;

    if (isIosDevice) {
      iosTimer = setTimeout(() => {
        setIsIos(true);
        setShowBanner(true);
      }, 4500);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowBanner(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    return () => {
      if (iosTimer) clearTimeout(iosTimer);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setShowBanner(false);
      localStorage.setItem(DISMISS_KEY, "true");
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShowBanner(false);
    localStorage.setItem(DISMISS_KEY, "true");
  };

  if (!showBanner) return null;

  return (
    <div
      role="dialog"
      aria-label={t("installTitle")}
      className="fixed left-4 right-4 z-40 mx-auto max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)]/95 p-4 shadow-2xl backdrop-blur-xl bottom-[calc(6.25rem+env(safe-area-inset-bottom))] md:bottom-6 md:left-auto md:right-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[#f5f0e8]">
          <Image
            src="/icons/icon-192x192.png"
            alt="Planoka"
            fill
            sizes="48px"
            className="object-contain p-1"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h4 className="text-sm font-bold text-[var(--color-text-primary)]">
            {t("installTitle")}
          </h4>
          <p className="text-xs leading-relaxed text-[var(--color-text-secondary)]">
            {t("installDesc")}
          </p>

          {isIos && !deferredPrompt ? (
            <p className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-[var(--color-primary)]">
              <Share className="h-3.5 w-3.5 shrink-0" />
              <span>{t("iosInstruction")}</span>
            </p>
          ) : (
            <div className="pt-1.5">
              <Button
                onClick={handleInstallClick}
                size="sm"
                className="h-8 rounded-full bg-[var(--color-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                {t("installButton")}
              </Button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t("dismiss")}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--color-text-tertiary)] transition-colors hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

