"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, m } from "motion/react";
import { Bell, Settings } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { NotificationList } from "@/components/notifications/NotificationList";
import { useNotifications } from "@/hooks/useNotifications";
import { getPopoverMotion, useMotionLevel } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function NotificationCenter({
  isReelsRoute = false,
}: {
  isReelsRoute?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("notifications");
  const tNav = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const motionLevel = useMotionLevel();
  const popoverMotion = getPopoverMotion(motionLevel);

  const { notifications, unreadCount, isLoading, markAsRead, markAllAsRead } =
    useNotifications(20);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open || isMobile) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, isMobile]);

  useEffect(() => {
    if (isLoading) return;

    // iPhone et ordinateur : badge piloté par l'API
    if ("setAppBadge" in navigator) {
      if (unreadCount > 0)
        void navigator.setAppBadge(unreadCount).catch(() => {});
      else void navigator.clearAppBadge().catch(() => {});
    }

    // Android : le badge disparaît quand on ferme les notifications
    if (
      unreadCount === 0 &&
      notifications.length > 0 &&
      "serviceWorker" in navigator
    ) {
      void navigator.serviceWorker.ready
        .then((registration) => registration.getNotifications())
        .then((list) => list.forEach((notification) => notification.close()));
    }
  }, [unreadCount, isLoading, notifications.length]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={tNav("notifications")}
        title={tNav("notifications")}
        className={cn(
          "interactive relative flex h-11 w-11 items-center justify-center rounded-full",
          isReelsRoute
            ? "text-white/80 hover:bg-white/10 hover:text-white"
            : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)]",
        )}
      >
        <Bell className="h-6 w-6" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Desktop popover */}
      <AnimatePresence>
        {open && !isMobile && (
          <m.div
            role="dialog"
            aria-label={t("title")}
            initial={popoverMotion.initial}
            animate={popoverMotion.animate}
            exit={popoverMotion.exit}
            className="absolute top-12 right-0 z-[60] flex max-h-[75dvh] w-96 flex-col overflow-hidden rounded-2xl bg-[var(--surface-floating)] shadow-[var(--shadow-floating)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
              <h2 className="text-sm font-bold text-[var(--color-text-primary)]">
                {t("title")}
              </h2>
              <div className="flex items-center gap-1">
                <Link
                  href={`/${locale}/profile/settings/notifications`}
                  onClick={() => setOpen(false)}
                  aria-label={t("settingsLink")}
                  className="interactive flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)]"
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href={`/${locale}/notifications`}
                  onClick={() => setOpen(false)}
                  className="interactive-link rounded-lg px-2 py-1 text-xs font-semibold text-[var(--color-primary)]"
                >
                  {t("viewAll")}
                </Link>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              <NotificationList
                notifications={notifications}
                isLoading={isLoading}
                onMarkAsRead={markAsRead}
                onMarkAllAsRead={markAllAsRead}
                onNavigate={() => setOpen(false)}
                compact
              />
            </div>
          </m.div>
        )}
      </AnimatePresence>

      {/* Mobile bottom sheet */}
      <Sheet open={open && isMobile} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[82dvh] rounded-t-3xl px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]"
        >
          <div className="mx-auto mt-2 h-1.5 w-11 rounded-full bg-[var(--color-border-strong)]" />
          <SheetHeader className="flex-row items-center justify-between px-1 py-2">
            <SheetTitle>{t("title")}</SheetTitle>
            <div className="flex items-center gap-2 pr-8">
              <Link
                href={`/${locale}/profile/settings/notifications`}
                onClick={() => setOpen(false)}
                className="interactive-link text-xs font-semibold text-[var(--color-text-secondary)]"
              >
                {t("settingsLink")}
              </Link>
              <Link
                href={`/${locale}/notifications`}
                onClick={() => setOpen(false)}
                className="interactive-link text-xs font-semibold text-[var(--color-primary)]"
              >
                {t("viewAll")}
              </Link>
            </div>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto py-2">
            <NotificationList
              notifications={notifications}
              isLoading={isLoading}
              onMarkAsRead={markAsRead}
              onMarkAllAsRead={markAllAsRead}
              onNavigate={() => setOpen(false)}
              compact
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
