"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Bell, Check, Info, MessageCircle, UserPlus, Zap } from "lucide-react";
import { formatRelativeDate, cn } from "@/lib/utils";
import { EmptyStateCard } from "@/components/common/EmptyStateCard";
import type { Notification, NotificationType } from "@/types";

const TYPE_ICONS: Record<NotificationType, React.ReactNode> = {
  boost: <Zap size={14} className="fill-[var(--color-primary)] text-[var(--color-primary)]" />,
  comment: <MessageCircle size={14} className="text-blue-500" />,
  follow: <UserPlus size={14} className="text-purple-500" />,
  system: <Info size={14} className="text-emerald-500" />,
};

function groupNotifications(items: Notification[]) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;

  const today: Notification[] = [];
  const thisWeek: Notification[] = [];
  const older: Notification[] = [];

  for (const item of items) {
    const ts = new Date(item.created_at).getTime();
    if (ts >= startOfToday) {
      today.push(item);
    } else if (ts >= startOfWeek) {
      thisWeek.push(item);
    } else {
      older.push(item);
    }
  }

  return { today, thisWeek, older };
}

export function NotificationList({
  notifications,
  isLoading,
  onMarkAsRead,
  onMarkAllAsRead,
  onNavigate,
  compact = false,
}: {
  notifications: Notification[];
  isLoading: boolean;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onNavigate?: () => void;
  compact?: boolean;
}) {
  const locale = useLocale() as "fr" | "en";
  const t = useTranslations("notifications");

  if (isLoading) {
    return (
      <div className="space-y-2.5 p-2">
        {Array.from({ length: compact ? 3 : 5 }).map((_, i) => (
          <div
            key={i}
            className="h-16 animate-pulse rounded-2xl bg-[var(--color-bg-surface)]"
          />
        ))}
      </div>
    );
  }

  if (notifications.length === 0) {
    if (compact) {
      return (
        <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-bg-surface)] text-[var(--color-text-tertiary)]">
            <Bell className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">{t("emptyTitle")}</p>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{t("emptyDesc")}</p>
        </div>
      );
    }
    return (
      <EmptyStateCard
        title={t("emptyTitle")}
        description={t("emptyDesc")}
        imageSrc="/images/mascot-notifications.png"
        imageAlt="Planoka"
      />
    );
  }

  const { today, thisWeek, older } = groupNotifications(notifications);
  const groups = [
    { key: "today", label: t("groups.today"), items: today },
    { key: "thisWeek", label: t("groups.thisWeek"), items: thisWeek },
    { key: "older", label: t("groups.older"), items: older },
  ].filter((g) => g.items.length > 0);

  const hasUnread = notifications.some((n) => !n.is_read);

  return (
    <div className="space-y-4">
      {hasUnread && (
        <div className="flex justify-end px-1">
          <button
            type="button"
            onClick={onMarkAllAsRead}
            className="interactive inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--color-bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-primary)] md:min-h-0"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {t("markAllAsRead")}
          </button>
        </div>
      )}

      {groups.map((group) => (
        <div key={group.key} className="space-y-1.5">
          <p className="px-2 text-[11px] font-bold tracking-wider text-[var(--color-text-tertiary)] uppercase">
            {group.label}
          </p>
          <div className="space-y-1">
            {group.items.map((item) => {
              const href = item.plan_id
                ? `/${locale}/plans/${item.plan_id}`
                : item.sender_id
                  ? `/${locale}/users/${item.sender_id}`
                  : `/${locale}/notifications`;

              return (
                <Link
                  key={item.id}
                  href={href}
                  onClick={() => {
                    if (!item.is_read) onMarkAsRead(item.id);
                    onNavigate?.();
                  }}
                  className={cn(
                    "interactive flex items-start gap-3 rounded-2xl p-3",
                    item.is_read
                      ? "bg-transparent hover:bg-[var(--color-bg-surface)]"
                      : "bg-[var(--color-primary-light)]/60 hover:bg-[var(--color-primary-light)]"
                  )}
                >
                  <div className="relative h-10 w-10 shrink-0">
                    {item.sender?.avatar_url ? (
                      <Image
                        src={item.sender.avatar_url}
                        alt={item.sender.nom || "Avatar"}
                        fill
                        sizes="40px"
                        className="rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-bg-surface)] text-sm font-bold text-[var(--color-primary)]">
                        {(item.sender?.nom?.[0] || "P").toUpperCase()}
                      </div>
                    )}
                    <span className="absolute -right-0.5 -bottom-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--surface-elevated)] shadow-xs">
                      {TYPE_ICONS[item.type]}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-snug text-[var(--color-text-primary)]">
                      {item.content}
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-text-tertiary)]">
                      {formatRelativeDate(item.created_at, locale)}
                    </p>
                  </div>

                  {!item.is_read && (
                    <span
                      className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--color-primary)]"
                      aria-hidden="true"
                    />
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
