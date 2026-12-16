"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useClerk, useUser } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import {
  Bell,
  Home,
  Languages,
  LogOut,
  Map,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Video,
} from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { handleHomeIconClick } from "@/lib/home-navigation";
import { useStore } from "@/store/useStore";

const navLinks = [
  { key: "home", href: "/plans", icon: Home },
  { key: "explore", href: "/explore", icon: Map },
  { key: "reels", href: "/reels", icon: Video },
  { key: "search", href: "/search", icon: Search },
] as const;

export function Navbar() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useClerk();
  const { user } = useUser();
  const { resolvedTheme, setTheme } = useTheme();
  const unreadCount = useStore((state) => state.unreadNotificationsCount);
  const initNotifications = useStore((state) => state.initNotifications);
  const [pendingNav, setPendingNav] = useState<{ from: string; href: string } | null>(null);
  const homeDestination = `/${locale}/plans`;
  const isReelsRoute = pathname.startsWith(`/${locale}/reels`);
  const activePendingHref = pendingNav?.from === pathname ? pendingNav.href : null;

  useEffect(() => {
    initNotifications();
  }, [initNotifications]);

  const isActivePath = (key: (typeof navLinks)[number]["key"]) => {
    if (key === "home") {
      return pathname === homeDestination || pathname === `${homeDestination}/`;
    }
    if (key === "explore") return pathname.startsWith(`/${locale}/explore`);
    if (key === "reels") return pathname.startsWith(`/${locale}/reels`);
    return pathname.startsWith(`/${locale}/search`);
  };

  const switchLocale = () => {
    const nextLocale = locale === "fr" ? "en" : "fr";
    const nextPath = pathname.replace(/^\/(fr|en)(?=\/|$)/, `/${nextLocale}`);
    router.push(`${nextPath}${window.location.search}${window.location.hash}`);
  };

  return (
    <>
      <header className={cn(
        "sticky top-0 z-[60] flex h-[calc(var(--layout-topbar-height)+env(safe-area-inset-top))] items-center justify-between border-b px-3 pt-[env(safe-area-inset-top)] backdrop-blur-xl sm:px-5",
        isReelsRoute
          ? "border-white/10 bg-black/60 text-white"
          : "border-[var(--color-border)] bg-[var(--color-bg-page)]/90",
      )}>
        <div className="flex min-w-0 items-center">
          <Link href={homeDestination} className="flex items-center" aria-label="Planoka">
            <Image
              src="/icons/logo.png"
              alt="Planoka"
              width={110}
              height={40}
              className="h-7 w-auto sm:h-8"
              priority
            />
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link
            href={`/${locale}/plans/new`}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-primary)] text-white transition-colors hover:bg-[var(--color-primary-hover)] md:h-10 md:w-auto md:gap-2 md:rounded-full md:px-4"
            aria-label={t("createPlan")}
            title={t("createPlan")}
          >
            <Plus className="h-6 w-6" aria-hidden="true" />
            <span className="hidden text-sm font-semibold md:inline">{t("createPlan")}</span>
          </Link>

          <Link
            href={`/${locale}/notifications`}
            className={cn(
              "relative flex h-11 w-11 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]",
              isReelsRoute
                ? "text-white/80 hover:bg-white/10 hover:text-white"
                : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)]",
            )}
            aria-label={t("notifications")}
            title={t("notifications")}
          >
            <Bell className="h-6 w-6" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Link>

          <Link
            href={`/${locale}/profile/settings`}
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]",
              isReelsRoute
                ? "text-white/80 hover:bg-white/10 hover:text-white"
                : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)]",
            )}
            aria-label={t("settings")}
            title={t("settings")}
          >
            <Settings className="h-6 w-6" aria-hidden="true" />
          </Link>

          {user ? (
            <details className="relative ml-1">
              <summary
                className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] [&::-webkit-details-marker]:hidden"
                aria-label={t("profileMenu")}
                title={t("profileMenu")}
              >
                <span
                  className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[var(--color-primary-light)] bg-cover bg-center text-sm font-semibold text-[var(--color-primary)] ring-1 ring-[var(--color-border)]"
                  style={
                    user.imageUrl
                      ? { backgroundImage: `url(${JSON.stringify(user.imageUrl)})` }
                      : undefined
                  }
                  aria-hidden="true"
                >
                  {!user.imageUrl && (user.firstName?.[0] ?? user.username?.[0] ?? "P")}
                </span>
              </summary>
              <div className="absolute right-0 top-12 z-[70] w-56 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-1.5 shadow-lg">
                <div className="border-b border-[var(--color-border)] px-3 py-2">
                  <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
                    {user.fullName ?? user.username}
                  </p>
                  <p className="truncate text-xs text-[var(--color-text-tertiary)]">
                    {user.primaryEmailAddress?.emailAddress}
                  </p>
                </div>
                <Link
                  href={`/${locale}/profile`}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                >
                  {t("myProfile")}
                </Link>
                <Link
                  href={`/${locale}/profile/favorites`}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                >
                  {t("saved")}
                </Link>
                <Link
                  href={`/${locale}/profile/settings`}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                  {t("settings")}
                </Link>
                <button
                  type="button"
                  onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                >
                  {resolvedTheme === "dark" ? (
                    <Sun className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Moon className="h-4 w-4" aria-hidden="true" />
                  )}
                  {t("theme")}
                </button>
                <button
                  type="button"
                  onClick={switchLocale}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                >
                  <Languages className="h-4 w-4" aria-hidden="true" />
                  {t("language")}
                </button>
                <button
                  type="button"
                  onClick={() => void signOut({ redirectUrl: `/${locale}` })}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  {t("signOut")}
                </button>
              </div>
            </details>
          ) : (
            <Link
              href={`/${locale}/sign-in`}
              className={cn(
                "flex min-h-11 items-center rounded-full px-3 text-sm font-semibold hover:bg-[var(--color-bg-surface)]",
                isReelsRoute ? "text-white" : "text-[var(--color-text-primary)]",
              )}
            >
              {t("signIn")}
            </Link>
          )}
        </div>
      </header>

      <aside className="group fixed inset-y-0 left-0 z-50 hidden w-[var(--layout-sidebar-width-compact)] flex-col overflow-hidden border-r border-[var(--color-border)] bg-[var(--color-bg-page)] px-1 pt-6 transition-[width,padding] duration-300 ease-out motion-reduce:transition-none md:top-[calc(var(--layout-topbar-height)+env(safe-area-inset-top))] md:flex min-[1280px]:hover:w-[var(--layout-sidebar-width)] min-[1280px]:focus-within:w-[var(--layout-sidebar-width)] min-[1280px]:group-hover:px-4 min-[1280px]:group-focus-within:px-4">
        <nav className="flex flex-1 flex-col justify-center gap-2" aria-label={t("mainNavigation")}>
          {navLinks.map((link) => {
            const href = `/${locale}${link.href}`;
            const current = isActivePath(link.key);
            const active = activePendingHref ? activePendingHref === href : current;
            const Icon = link.icon;

            return (
              <Link
                key={link.key}
                href={href}
                prefetch
                onClick={(event) => {
                  if (link.key === "home") handleHomeIconClick(event, current);
                  if (!current) setPendingNav({ from: pathname, href });
                }}
                aria-label={t(link.key)}
                aria-current={active ? "page" : undefined}
                title={t(link.key)}
                className={cn(
                  "relative flex h-12 w-full items-center justify-center gap-0 rounded-lg px-3 text-[var(--text-nav)] text-[var(--color-text-primary)] transition-[background-color,gap,justify-content] hover:bg-[var(--color-bg-surface)] focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] motion-reduce:transition-none min-[1280px]:group-hover:justify-between min-[1280px]:group-hover:gap-4 min-[1280px]:group-focus-within:justify-between min-[1280px]:group-focus-within:gap-4",
                  active && "font-bold",
                )}
              >
                {active && (
                  <span
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-full bg-[var(--color-primary)]"
                    aria-hidden="true"
                  />
                )}
                <span className="inline-block min-w-0 max-w-0 -translate-x-2 overflow-hidden truncate text-sm opacity-0 transition-[max-width,opacity,transform] duration-300 ease-out motion-reduce:transition-none min-[1280px]:group-hover:max-w-40 min-[1280px]:group-hover:translate-x-0 min-[1280px]:group-hover:opacity-100 min-[1280px]:group-focus-within:max-w-40 min-[1280px]:group-focus-within:translate-x-0 min-[1280px]:group-focus-within:opacity-100">
                  {t(link.key)}
                </span>
                <Icon
                  className="h-[var(--size-icon)] w-[var(--size-icon)] shrink-0"
                  fill={active ? "currentColor" : "none"}
                  strokeWidth={active ? 2.5 : 1.8}
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
