"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Home, Compass, Heart, User, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { key: "home", href: "/plans", icon: Home },        // ← Important
  { key: "explore", href: "/search", icon: Compass },
  { key: "add", href: "/plans/new", icon: Plus, isCenter: true },
  { key: "favorites", href: "/profile/favorites", icon: Heart },
  { key: "profile", href: "/profile", icon: User },
] as const;

export function TabBarMobile() {
  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations("nav");
  const [pendingTab, setPendingTab] = useState<{ from: string; key: string } | null>(null);
  const activePendingKey = pendingTab && pendingTab.from === pathname ? pendingTab.key : null;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 transform-gpu border-t border-[var(--color-border)] bg-[var(--color-bg-card)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <div className="mx-auto flex h-16 max-w-md items-center justify-around px-2">
      {tabs.map((tab) => {
        let isCurrentPath = false;

        if (tab.key === "home") {
          // Accueil → /plans
          isCurrentPath =
            pathname === `/${locale}/plans` ||
            pathname === `/${locale}/plans/` ||
            pathname === `/${locale}` ||
            pathname === `/${locale}/`;
        } else if (tab.key === "explore") {
          isCurrentPath = pathname.startsWith(`/${locale}/search`);
        } else if (tab.key === "profile") {
          isCurrentPath =
            pathname.startsWith(`/${locale}${tab.href}`) &&
            !pathname.includes("/favorites");
        } else {
          isCurrentPath = pathname.startsWith(`/${locale}${tab.href}`);
        }

        const isActive = activePendingKey ? activePendingKey === tab.key : isCurrentPath;
        const Icon = tab.icon;
        const isCenter = tab.key === "add";

        if (isCenter) {
          return (
            <Link
              key={tab.key}
              href={`/${locale}${tab.href}`}
              prefetch={true}
              onClick={() => {
                if (!isCurrentPath) {
                  setPendingTab({ from: pathname, key: tab.key });
                }
              }}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-primary)] text-white shadow-md transition-transform active:scale-90"
              aria-label={t("addPlan")}
            >
              <Icon className="h-5 w-5" />
            </Link>
          );
        }

        return (
          <Link
            key={tab.key}
            href={`/${locale}${tab.href}`}
            prefetch={true}
            onClick={() => {
              if (!isCurrentPath) {
                setPendingTab({ from: pathname, key: tab.key });
              }
            }}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all active:scale-90",
              isActive
                ? "text-[var(--color-primary)]"
                : "text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]"
            )}
          >
            <Icon
              className={cn(
                "h-5 w-5 transition-all",
                isActive && "text-[var(--color-primary)] scale-110"
              )}
              strokeWidth={isActive ? 2.5 : 2}
            />
            <span className={cn(isActive && "font-semibold")}>{t(tab.key)}</span>
          </Link>
        );
      })}
      </div>
    </nav>
  );
}