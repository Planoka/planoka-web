"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PwaInstallModal } from "@/components/pwa/PwaInstallModal";
import { usePwaInstall } from "@/hooks/usePwaInstall";

export function InstallPwaBanner() {
  const t = useTranslations("pwa");
  const {
    isInstalled,
    engaged,
    dismissed,
    inAppName,
    installState,
    modalMode,
    setModalMode,
    install,
    dismissBanner,
  } = usePwaInstall();

  const showBanner = !isInstalled && engaged && !dismissed;

  return (
    <>
      {showBanner && (
        <div
          role="dialog"
          aria-label={t("installTitle")}
          className="fixed right-4 bottom-[calc(6.25rem+env(safe-area-inset-bottom))] left-4 z-40 mx-auto max-w-md rounded-2xl bg-[var(--surface-floating)]/95 p-4 shadow-[var(--shadow-floating)] backdrop-blur-xl md:hidden"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#f5f0e8]">
              <Image
                src="/icons/icon-192.png"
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

              <div className="pt-1.5">
                <Button
                  type="button"
                  onClick={() => void install()}
                  loading={installState === "installing"}
                  size="sm"
                  className="rounded-full bg-[var(--color-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  {t("installButton")}
                </Button>
              </div>
            </div>

            <button
              type="button"
              onClick={dismissBanner}
              aria-label={t("dismiss")}
              className="interactive flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-text-tertiary)] hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <PwaInstallModal
        mode={modalMode}
        inAppName={inAppName}
        onOpenChange={(open) => {
          if (!open) setModalMode(null);
        }}
      />
    </>
  );
}
