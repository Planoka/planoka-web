"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useUser } from "@clerk/nextjs";
import { Clapperboard, Home, MapPin, Search, User } from "lucide-react";
import { m } from "motion/react";
import { cn } from "@/lib/utils";
import { spring, useMotionLevel } from "@/lib/motion";
import { handleHomeIconClick } from "@/lib/home-navigation";

const tabs = [
  { key: "home", href: "/plans", icon: Home },
  { key: "explore", href: "/explore", icon: MapPin },
  { key: "reels", href: "/reels", icon: Clapperboard },
  { key: "search", href: "/search", icon: Search },
  { key: "profile", href: "/profile", icon: User },
] as const;

export function TabBarMobile() {
  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations("nav");
  const { user } = useUser();
  const motionLevel = useMotionLevel();
  const homeDestination = `/${locale}/plans`;
  const isReelsRoute = pathname.startsWith(`/${locale}/reels`);

  const isCurrentPath = (key: (typeof tabs)[number]["key"]) => {
    if (key === "home") return pathname === homeDestination || pathname === `${homeDestination}/`;
    if (key === "explore") return pathname.startsWith(`/${locale}/explore`);
    if (key === "reels") return pathname.startsWith(`/${locale}/reels`);
    if (key === "profile") return pathname.startsWith(`/${locale}/profile`);
    return pathname.startsWith(`/${locale}/search`);
  };

  return (
    <nav
      className={`fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden ${
        isReelsRoute ? "border-white/10 bg-black/80" : "border-[var(--color-border)] bg-[var(--color-bg-page)]/95"
      }`}
      aria-label={t("mainNavigation")}
    >
      <div className="mx-auto grid h-[var(--layout-bottom-bar-height)] max-w-lg grid-cols-5 items-center px-1">
        {tabs.map((tab) => {
          const active = isCurrentPath(tab.key);
          const Icon = tab.icon;
          const href = `/${locale}${tab.href}`;
          const label = tab.key === "explore" ? (locale === "fr" ? "Carte" : "Map") : t(tab.key);

          return (
            <Link
              key={tab.key}
              href={href}
              prefetch
              onClick={(event) => {
                if (tab.key === "home") handleHomeIconClick(event, active);
              }}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={cn(
                "interactive relative flex h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1",
                isReelsRoute
                  ? "text-white/75 hover:bg-white/10"
                  : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)]",
                active && "text-[var(--color-primary)]",
              )}
            >
              {tab.key === "profile" && user?.imageUrl ? (
                <span
                  className={cn(
                    "h-6 w-6 rounded-full bg-cover bg-center ring-1",
                    active ? "ring-2 ring-[var(--color-primary)]" : "ring-[var(--color-border)]",
                  )}
                  style={{ backgroundImage: `url(${JSON.stringify(user.imageUrl)})` }}
                  aria-hidden="true"
                />
              ) : (
                <Icon
                  className="h-5 w-5"
                  fill={active ? "currentColor" : "none"}
                  strokeWidth={active ? 2.4 : 1.8}
                  aria-hidden="true"
                />
              )}
              <span className={cn("max-w-full truncate text-[10px] leading-tight", active ? "font-semibold" : "font-medium")}>
                {label}
              </span>
              {active && (
                <m.span
                  layoutId={motionLevel === "off" ? undefined : "mobile-tab-indicator"}
                  transition={spring.soft}
                  className="absolute top-0.5 h-0.5 w-6 rounded-full bg-[var(--color-primary)]"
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
