"use client";

import Link from "next/link";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { ArrowLeft, BellRing, Loader2, Settings, Smartphone } from "lucide-react";
import { useNotifications } from "@/hooks/useNotifications";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { PwaInstallModal } from "@/components/pwa/PwaInstallModal";
import { NotificationList } from "@/components/notifications/NotificationList";

export default function NotificationsPage() {
  const t = useTranslations("notifications");
  const locale = useLocale();
  const router = useRouter();

  const { notifications, isLoading, markAsRead, markAllAsRead } = useNotifications(50);
  const push = usePushNotifications();
  const { isInstalled, platform, inAppName, modalMode, setModalMode, install } = usePwaInstall();

  const isIosUninstalled =
    !isInstalled && (platform === "ios-safari" || platform === "ios-other");

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined" && window.history.length > 1) {
                router.back();
              } else {
                router.push(`/${locale}/plans`);
              }
            }}
            className="interactive flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)] md:hidden"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">{t("title")}</h1>
        </div>

        <Link
          href={`/${locale}/profile/settings/notifications`}
          className="interactive inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--surface-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-text-secondary)] shadow-[var(--shadow-surface)] hover:text-[var(--color-primary)] md:min-h-0"
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
          {t("settingsLink")}
        </Link>
      </div>

      {isIosUninstalled ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--surface-elevated)] p-4 shadow-[var(--shadow-surface)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
              <Smartphone size={18} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                {t("iosInstallRequired")}
              </p>
              <p className="text-xs text-[var(--color-text-secondary)]">{t("pushPromptDesc")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void install()}
            className="interactive rounded-full bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
          >
            {t("iosInstallAction")}
          </button>
        </div>
      ) : (
        push.isSupported &&
        push.isConfigured !== false && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--surface-elevated)] p-4 shadow-[var(--shadow-surface)]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                <BellRing size={18} />
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {t("pushTitle")}
                </p>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  {push.isSubscribed
                    ? t("pushEnabledDesc")
                    : push.permission === "denied"
                      ? t("pushDeniedDesc")
                      : t("pushPromptDesc")}
                </p>
              </div>
            </div>
            {push.isSubscribed ? (
              <button
                type="button"
                disabled={push.isLoading}
                onClick={() => void push.disablePush()}
                className="interactive rounded-full bg-[var(--color-bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--color-text-secondary)]"
              >
                {push.isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("pushDisable")}
              </button>
            ) : (
              <button
                type="button"
                disabled={push.isLoading || push.permission === "denied"}
                onClick={() => void push.enablePush()}
                className="interactive rounded-full bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
              >
                {push.isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("pushEnable")}
              </button>
            )}
          </div>
        )
      )}

      <NotificationList
        notifications={notifications}
        isLoading={isLoading}
        onMarkAsRead={markAsRead}
        onMarkAllAsRead={markAllAsRead}
      />

      <PwaInstallModal
        mode={modalMode}
        inAppName={inAppName}
        onOpenChange={(open) => {
          if (!open) setModalMode(null);
        }}
      />
    </div>
  );
}
