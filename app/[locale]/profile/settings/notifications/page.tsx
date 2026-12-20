"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@clerk/nextjs";
import { ArrowLeft, BellRing, Moon, Send, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { PwaInstallModal } from "@/components/pwa/PwaInstallModal";
import { IS_MOCK_MODE, notificationsApi, unwrapApiData } from "@/lib/api";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

interface NotificationPrefsState {
  pushEnabled: boolean;
  newFollower: boolean;
  boost: boolean;
  categoryPlans: boolean;
  planStatus: boolean;
  commentsInApp: boolean;
}

const DEFAULT_PREFS: NotificationPrefsState = {
  pushEnabled: true,
  newFollower: true,
  boost: true,
  categoryPlans: true,
  planStatus: true,
  commentsInApp: true,
};

function ToggleSwitch({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "interactive relative h-7 w-12 shrink-0 rounded-full transition-colors",
        checked ? "bg-[var(--color-primary)]" : "bg-[var(--color-border-strong)]"
      )}
    >
      <span
        className={cn(
          "block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150",
          checked ? "translate-x-6" : "translate-x-1"
        )}
      />
    </button>
  );
}

export default function NotificationSettingsPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("notifications");
  const tp = useTranslations("notifications.preferences");
  const { isSignedIn } = useAuth();
  const push = usePushNotifications();
  const { isInstalled, platform, inAppName, modalMode, setModalMode, install } = usePwaInstall();

  const [prefs, setPrefs] = useState<NotificationPrefsState>(DEFAULT_PREFS);
  const [loading, setLoading] = useState(!IS_MOCK_MODE && Boolean(isSignedIn));
  const [sendingTest, setSendingTest] = useState(false);

  const isIosUninstalled =
    !isInstalled && (platform === "ios-safari" || platform === "ios-other");

  useEffect(() => {
    if (IS_MOCK_MODE || !isSignedIn) {
      return;
    }
    notificationsApi
      .getPreferences()
      .then((res) => {
        const data = unwrapApiData<Partial<NotificationPrefsState>>(res.data);
        if (data) {
          setPrefs({
            pushEnabled: data.pushEnabled ?? true,
            newFollower: data.newFollower ?? true,
            boost: data.boost ?? true,
            categoryPlans: data.categoryPlans ?? true,
            planStatus: data.planStatus ?? true,
            commentsInApp: data.commentsInApp ?? true,
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isSignedIn]);

  const handleToggle = async (key: keyof NotificationPrefsState, value: boolean) => {
    const prev = prefs;
    setPrefs({ ...prefs, [key]: value });

    if (key === "pushEnabled") {
      if (value && !push.isSubscribed) {
        if (isIosUninstalled) {
          setPrefs(prev);
          await install();
          return;
        }
        await push.enablePush();
      } else if (!value && push.isSubscribed) {
        await push.disablePush();
      }
    }

    if (IS_MOCK_MODE || !isSignedIn) return;
    try {
      await notificationsApi.updatePreferences({ [key]: value });
      notify.successMessage(tp("saved"));
    } catch {
      setPrefs(prev);
      notify.errorMessage(tp("saveFailed"));
    }
  };

  const handleSendTest = async () => {
    setSendingTest(true);
    try {
      const res = await notificationsApi.sendTestPush();
      const data = unwrapApiData<{ delivered?: number }>(res.data);
      notify.successMessage(tp("testSent", { count: data?.delivered ?? 0 }));
    } catch {
      notify.errorMessage(tp("testFailed"));
    } finally {
      setSendingTest(false);
    }
  };

  const prefRows: { key: keyof Omit<NotificationPrefsState, "pushEnabled">; title: string; desc: string }[] = [
    { key: "newFollower", title: tp("newFollower"), desc: tp("newFollowerDesc") },
    { key: "boost", title: tp("boost"), desc: tp("boostDesc") },
    { key: "categoryPlans", title: tp("categoryPlans"), desc: tp("categoryPlansDesc") },
    { key: "planStatus", title: tp("planStatus"), desc: tp("planStatusDesc") },
    { key: "commentsInApp", title: tp("commentsInApp"), desc: tp("commentsInAppDesc") },
  ];

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 pb-24 md:py-10">
      <div className="mb-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (typeof window !== "undefined" && window.history.length > 1) {
              router.back();
            } else {
              router.push(`/${locale}/profile/settings`);
            }
          }}
          aria-label="Back"
          className="interactive flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-bold text-[var(--color-text-primary)] sm:text-2xl">
          {tp("title")}
        </h1>
      </div>

      {isIosUninstalled && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--surface-elevated)] p-4 shadow-[var(--shadow-surface)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                {t("iosInstallRequired")}
              </p>
              <p className="text-xs text-[var(--color-text-secondary)]">{t("pushPromptDesc")}</p>
            </div>
          </div>
          <Button type="button" size="sm" onClick={() => void install()}>
            {t("iosInstallAction")}
          </Button>
        </div>
      )}

      {push.permission === "denied" && (
        <div className="mb-5 rounded-2xl bg-[var(--color-danger)]/10 p-4 text-xs leading-relaxed text-[var(--color-danger)]">
          {t("softPromptDeniedHint")}
        </div>
      )}

      {/* Master Push Toggle */}
      <div className="mb-5 flex items-center justify-between gap-4 rounded-2xl bg-[var(--surface-elevated)] p-4 shadow-[var(--shadow-surface)]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
            <BellRing className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">
              {tp("masterLabel")}
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">{tp("masterDesc")}</p>
          </div>
        </div>
        <ToggleSwitch
          checked={prefs.pushEnabled}
          disabled={loading}
          label={tp("masterLabel")}
          onChange={(v) => void handleToggle("pushEnabled", v)}
        />
      </div>

      {/* Per-type toggles */}
      <div className="mb-5 divide-y divide-[var(--color-border)] rounded-2xl bg-[var(--surface-elevated)] shadow-[var(--shadow-surface)]">
        {prefRows.map((row) => (
          <div key={row.key} className="flex items-center justify-between gap-4 p-4">
            <div>
              <p className="text-sm font-medium text-[var(--color-text-primary)]">{row.title}</p>
              <p className="text-xs text-[var(--color-text-secondary)]">{row.desc}</p>
            </div>
            <ToggleSwitch
              checked={prefs[row.key]}
              disabled={loading}
              label={row.title}
              onChange={(v) => void handleToggle(row.key, v)}
            />
          </div>
        ))}
      </div>

      {/* Quiet Hours explanation */}
      <div className="mb-6 flex items-start gap-3 rounded-2xl bg-[var(--surface-elevated)] p-4 shadow-[var(--shadow-surface)]">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)]">
          <Moon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">
            {tp("quietHoursTitle")}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
            {tp("quietHoursDesc")}
          </p>
        </div>
      </div>

      {/* Test Push Button */}
      <Button
        type="button"
        variant="outline"
        loading={sendingTest}
        disabled={IS_MOCK_MODE || !isSignedIn}
        onClick={() => void handleSendTest()}
        className="w-full gap-2 rounded-2xl py-6"
      >
        <Send className="h-4 w-4" />
        {tp("sendTest")}
      </Button>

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
