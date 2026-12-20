"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BellRing, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { PwaInstallModal } from "@/components/pwa/PwaInstallModal";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { usePwaInstall } from "@/hooks/usePwaInstall";

const SOFT_PROMPT_EVENT = "planoka:push-soft-prompt";
const SOFT_PROMPT_DISMISSED_KEY = "planoka_push_soft_prompt_dismissed_v1";

export function requestPushSoftPrompt() {
  if (typeof window === "undefined") return;
  if (localStorage.getItem(SOFT_PROMPT_DISMISSED_KEY) === "true") return;
  window.dispatchEvent(new Event(SOFT_PROMPT_EVENT));
}

export function PushSoftPromptSheet() {
  const t = useTranslations("notifications");
  const [open, setOpen] = useState(false);
  const { isSupported, isSubscribed, permission, isLoading, enablePush } =
    usePushNotifications();
  const { isInstalled, platform, inAppName, modalMode, setModalMode, install } =
    usePwaInstall();

  const isIosUninstalled =
    !isInstalled && (platform === "ios-safari" || platform === "ios-other");

  useEffect(() => {
    const handler = () => {
      if (isSubscribed) return;
      if (!isSupported && !isIosUninstalled) return;
      setOpen(true);
    };
    window.addEventListener(SOFT_PROMPT_EVENT, handler);
    return () => window.removeEventListener(SOFT_PROMPT_EVENT, handler);
  }, [isIosUninstalled, isSubscribed, isSupported]);

  const handleDismiss = () => {
    setOpen(false);
    try {
      localStorage.setItem(SOFT_PROMPT_DISMISSED_KEY, "true");
    } catch {
      // Ignore storage errors
    }
  };

  const handleEnable = async () => {
    if (isIosUninstalled) {
      setOpen(false);
      await install();
      return;
    }
    const ok = await enablePush();
    if (ok) {
      setOpen(false);
    }
  };

  return (
    <>
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent className="sm:max-w-md">
          <ResponsiveDialogHeader>
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
              {isIosUninstalled ? (
                <Smartphone className="h-6 w-6" aria-hidden="true" />
              ) : (
                <BellRing className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <ResponsiveDialogTitle>
              {isIosUninstalled ? t("iosInstallRequired") : t("softPromptTitle")}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              {permission === "denied" ? t("softPromptDeniedHint") : t("softPromptDesc")}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <ResponsiveDialogFooter>
            <Button type="button" variant="ghost" onClick={handleDismiss}>
              {t("softPromptLater")}
            </Button>
            {permission !== "denied" && (
              <Button type="button" loading={isLoading} onClick={() => void handleEnable()}>
                {isIosUninstalled ? t("iosInstallAction") : t("pushEnable")}
              </Button>
            )}
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <PwaInstallModal
        mode={modalMode}
        inAppName={inAppName}
        onOpenChange={(isOpen) => {
          if (!isOpen) setModalMode(null);
        }}
      />
    </>
  );
}
