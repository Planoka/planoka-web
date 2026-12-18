"use client";

import Link from "next/link";
import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { formatDistanceToNow } from "date-fns";
import { fr, enUS } from "date-fns/locale";
import { Bell, BellRing, Zap, MessageCircle, Info, Check, ArrowLeft, UserPlus, Loader2 } from "lucide-react";
import { useNotifications } from "@/hooks/useNotifications";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import type { NotificationType } from "@/types";

const ICONS: Record<NotificationType, React.ReactNode> = {
  boost: <Zap size={16} className="fill-[var(--color-primary)] text-[var(--color-primary)]" />,
  comment: <MessageCircle size={16} className="text-blue-500" />,
  follow: <UserPlus size={16} className="text-purple-500" />,
  system: <Info size={16} className="text-green-500" />,
};

export default function NotificationsPage() {
  const t = useTranslations("notifications");
  const locale = useLocale();
  const router = useRouter();
  const dateLocale = locale === "fr" ? fr : enUS;

  const { notifications, isLoading, markAsRead, markAllAsRead } = useNotifications(50);
  const push = usePushNotifications();

  // Mark all as read when leaving the page? No, let the user click them or use the mark all button.

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (typeof window !== "undefined" && window.history.length > 1) {
                router.back();
              } else {
                router.push(`/${locale}/plans`);
              }
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)] md:hidden"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">
            {t("title", { fallback: "Notifications" })}
          </h1>
        </div>
        {notifications.some((n) => !n.is_read) && (
          <button
            onClick={markAllAsRead}
            className="flex items-center gap-1.5 rounded-full bg-[var(--color-bg-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text-secondary)] shadow-sm transition-colors hover:bg-[var(--color-bg-card)] hover:text-[var(--color-primary)]"
          >
            <Check size={16} />
            <span className="hidden sm:inline">
              {t("markAllAsRead", { fallback: "Tout marquer comme lu" })}
            </span>
          </button>
        )}
      </div>

      {push.isSupported && push.isConfigured !== false && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
              <BellRing size={18} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                Notifications sur cet appareil
              </p>
              <p className="text-xs text-[var(--color-text-secondary)]">
                {push.isSubscribed
                  ? "Activées — vous recevrez les alertes même en arrière-plan."
                  : push.permission === "denied"
                    ? "Bloquées par le navigateur — autorisez-les dans les paramètres du site."
                    : "Recevez les boosts, commentaires et abonnements sur votre téléphone."}
              </p>
            </div>
          </div>
          {push.isSubscribed ? (
            <button
              type="button"
              disabled={push.isLoading}
              onClick={() => void push.disablePush()}
              className="rounded-full border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-border)]/50 disabled:opacity-50"
            >
              {push.isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Désactiver"}
            </button>
          ) : (
            <button
              type="button"
              disabled={push.isLoading || push.permission === "denied"}
              onClick={() => void push.enablePush()}
              className="rounded-full bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
            >
              {push.isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Activer"}
            </button>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-surface)]" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-bg-surface)] text-[var(--color-text-tertiary)]">
            <Bell size={32} />
          </div>
          <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
            {t("emptyTitle", { fallback: "Aucune notification" })}
          </h2>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
            {t("emptyDesc", {
              fallback: "Vous n'avez pas de nouvelles notifications pour le moment.",
            })}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {notifications.map((notif) => {
            const isUnread = !notif.is_read;
            const timeAgo = formatDistanceToNow(new Date(notif.created_at), {
              addSuffix: true,
              locale: dateLocale,
            });

            const href = notif.plan_id
              ? `/${locale}/plans/${notif.plan_id}`
              : notif.sender_id
                ? `/${locale}/users/${notif.sender_id}`
                : "#";

            return (
              <Link
                key={notif.id}
                href={href}
                onClick={() => markAsRead(notif.id)}
                className={cn(
                  "relative flex items-start gap-4 rounded-2xl border p-4 transition-all hover:border-[var(--color-primary)]/30 hover:shadow-md",
                  isUnread
                    ? "border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5"
                    : "border-[var(--color-border)] bg-[var(--color-bg-card)]"
                )}
              >
                {/* Unread dot indicator */}
                {isUnread && (
                  <span className="absolute top-4 left-2 h-2 w-2 rounded-full bg-[var(--color-primary)]" />
                )}

                {/* Avatar / Icon */}
                <div className="relative shrink-0">
                  {notif.sender ? (
                    <div className="relative h-12 w-12 overflow-hidden rounded-full border border-[var(--color-border)] bg-[var(--color-bg-surface)]">
                      {notif.sender.avatar_url ? (
                        <Image
                          src={notif.sender.avatar_url}
                          alt={notif.sender.nom}
                          fill
                          sizes="48px"
                          className="object-cover"
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center font-bold text-[var(--color-text-secondary)]">
                          {notif.sender.nom.charAt(0)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-bg-surface)]">
                      <Bell size={20} className="text-[var(--color-text-secondary)]" />
                    </div>
                  )}
                  {/* Small Type Icon overlay */}
                  <div className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-white shadow-sm dark:border-[var(--color-bg-card)] dark:bg-[var(--color-bg-card)]">
                    {ICONS[notif.type]}
                  </div>
                </div>

                {/* Content */}
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-[var(--color-text-primary)]">
                    {notif.sender && <span className="mr-1 font-bold">{notif.sender.nom}</span>}
                    {notif.content}
                  </p>
                  {notif.plan && (
                    <p className="mt-1 line-clamp-1 text-sm font-medium text-[var(--color-text-secondary)]">
                      {notif.plan.titre}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-[var(--color-text-tertiary)]">{timeAgo}</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
