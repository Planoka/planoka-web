"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Home, Map, Search, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { handleHomeIconClick } from "@/lib/home-navigation";

const tabs = [
  { key: "home", href: "/plans", icon: Home },
  { key: "explore", href: "/explore", icon: Map },
  { key: "reels", href: "/reels", icon: Video },
  { key: "search", href: "/search", icon: Search },
] as const;

export function TabBarMobile() {
  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations("nav");
  const homeDestination = `/${locale}/plans`;
  const isReelsRoute = pathname.startsWith(`/${locale}/reels`);

  const isCurrentPath = (key: (typeof tabs)[number]["key"]) => {
    if (key === "home") return pathname === homeDestination || pathname === `${homeDestination}/`;
    if (key === "explore") return pathname.startsWith(`/${locale}/explore`);
    if (key === "reels") return pathname.startsWith(`/${locale}/reels`);
    return pathname.startsWith(`/${locale}/search`);
  };

  return (
    <nav
      className={`fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden ${
        isReelsRoute ? "border-white/10 bg-black/80" : "border-[var(--color-border)] bg-[var(--color-bg-page)]/95"
      }`}
      aria-label={t("mainNavigation")}
    >
      <div className="mx-auto flex h-[var(--layout-bottom-bar-height)] max-w-lg items-center justify-around px-3">
        {tabs.map((tab) => {
          const active = isCurrentPath(tab.key);
          const Icon = tab.icon;
          const href = `/${locale}${tab.href}`;

          return (
            <Link
              key={tab.key}
              href={href}
              onClick={(event) => {
                if (tab.key === "home") handleHomeIconClick(event, active);
              }}
              aria-label={t(tab.key)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-11 w-11 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]",
                isReelsRoute
                  ? "text-white/75 hover:bg-white/10"
                  : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)]",
                active && "text-[var(--color-primary)]",
              )}
            >
              <Icon
                className="h-[var(--size-icon)] w-[var(--size-icon)]"
                fill={active ? "currentColor" : "none"}
                strokeWidth={active ? 2.5 : 1.8}
                aria-hidden="true"
              />
              {active && (
                <span
                  className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-[var(--color-primary)]"
                  aria-hidden="true"
                />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
