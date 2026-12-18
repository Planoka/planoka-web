"use client";

import { useTranslations } from "next-intl";
import { Bell, Mail, Zap, Tag, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type NotificationPrefs = {
  push: boolean;
  email: boolean;
  weekly: boolean;
  deals: boolean;
};

type StepNotificationsProps = {
  notifications: NotificationPrefs;
  onChange: (notifications: NotificationPrefs) => void;
};

const NOTIFICATION_OPTIONS = [
  { key: "push" as const, icon: Bell, titleKey: "notifications.push.title", descKey: "notifications.push.desc" },
  { key: "email" as const, icon: Mail, titleKey: "notifications.email.title", descKey: "notifications.email.desc" },
  { key: "weekly" as const, icon: Zap, titleKey: "notifications.weekly.title", descKey: "notifications.weekly.desc" },
  { key: "deals" as const, icon: Tag, titleKey: "notifications.deals.title", descKey: "notifications.deals.desc" },
];

function Toggle({ checked, onToggle }: { checked: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200",
        checked ? "bg-[var(--color-primary)]" : "bg-[var(--color-border-strong)]"
      )}
    >
      <span
        className={cn(
          "inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200",
          checked ? "translate-x-6" : "translate-x-1"
        )}
      />
    </button>
  );
}

export function StepNotifications({ notifications, onChange }: StepNotificationsProps) {
  const t = useTranslations("onboarding");

  const toggle = (key: keyof NotificationPrefs) => {
    onChange({ ...notifications, [key]: !notifications[key] });
  };

  return (
    <div>
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--color-primary-light)]">
          <Bell className="h-6 w-6 text-[var(--color-primary)]" aria-hidden="true" />
        </div>

        <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
          {t("notifications.title")}
        </h2>
        <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
          {t("notifications.subtitle")}
        </p>
      </div>

      <div className="space-y-2">
        {NOTIFICATION_OPTIONS.map((option) => (
          <div
            key={option.key}
            className={cn(
              "flex items-center gap-3 rounded-xl border p-3 transition-colors sm:p-4",
              notifications[option.key]
                ? "border-transparent bg-[var(--color-primary-light)]"
                : "border-[var(--color-border)] bg-[var(--color-bg-card)]"
            )}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[var(--color-bg-surface)] text-[var(--color-primary)] sm:h-11 sm:w-11">
              <option.icon className="h-5 w-5" aria-hidden="true" />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-[var(--color-text-primary)] sm:text-base">
                {t(option.titleKey)}
              </h3>
              <p className="text-xs text-[var(--color-text-tertiary)] sm:text-sm">
                {t(option.descKey)}
              </p>
            </div>

            <Toggle checked={notifications[option.key]} onToggle={() => toggle(option.key)} />
          </div>
        ))}
      </div>

      <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-card)] p-3 sm:p-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-text-tertiary)]" aria-hidden="true" />
        <div>
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            {t("notifications.summary")}
          </p>
          <p className="mt-0.5 text-xs text-[var(--color-text-tertiary)] sm:text-sm">
            {t("notifications.summaryDesc")}
          </p>
        </div>
      </div>
    </div>
  );
}