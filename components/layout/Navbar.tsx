"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useClerk, useUser } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import {
  Bell,
  Clapperboard,
  Download,
  Home,
  Languages,
  LogOut,
  MapPin,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { getPopoverMotion, spring, useMotionLevel } from "@/lib/motion";
import { handleHomeIconClick } from "@/lib/home-navigation";
import { clearAllClientCaches } from "@/lib/logout-cleanup";
import { useNotifications } from "@/hooks/useNotifications";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { PwaInstallModal } from "@/components/pwa/PwaInstallModal";
import { setLocaleCookie } from "@/lib/locale-cookie";

const navLinks = [
  { key: "home", href: "/plans", icon: Home },
  { key: "explore", href: "/explore", icon: MapPin },
  { key: "reels", href: "/reels", icon: Clapperboard },
  { key: "search", href: "/search", icon: Search },
] as const;

export function Navbar() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useClerk();
  const { user } = useUser();
  const queryClient = useQueryClient();
  const { resolvedTheme, setTheme } = useTheme();
  const { unreadCount } = useNotifications(20);
  const [pendingNav, setPendingNav] = useState<{ from: string; href: string } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const motionLevel = useMotionLevel();
  const popoverMotion = getPopoverMotion(motionLevel);
  const tPwa = useTranslations("pwa");
  const { isInstalled, inAppName, modalMode, setModalMode, install } = usePwaInstall();
  const homeDestination = `/${locale}/plans`;
  const isReelsRoute = pathname.startsWith(`/${locale}/reels`);
  const activePendingHref = pendingNav?.from === pathname ? pendingNav.href : null;

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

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
    setLocaleCookie(nextLocale);
    const nextPath = pathname.replace(/^\/(fr|en)(?=\/|$)/, `/${nextLocale}`);
    router.push(`${nextPath}${window.location.search}${window.location.hash}`);
  };

  return (
    <>
      {!isReelsRoute && (
      <header className={cn(
        "sticky top-0 z-50 flex h-[calc(var(--layout-topbar-height)+env(safe-area-inset-top))] items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-bg-page)]/90 px-3 pt-[env(safe-area-inset-top)] backdrop-blur-xl sm:px-5",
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
            href={`/${locale}/notifications`}
            prefetch
            className={cn(
              "interactive relative flex h-11 w-11 items-center justify-center rounded-full",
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
            prefetch
            className={cn(
              "interactive hidden h-11 w-11 items-center justify-center rounded-full sm:flex",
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
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label={t("profileMenu")}
                title={t("profileMenu")}
                className="interactive flex h-11 w-11 items-center justify-center rounded-full"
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
              </button>
              <AnimatePresence>
                {menuOpen && (
                  <m.div
                    role="menu"
                    initial={popoverMotion.initial}
                    animate={popoverMotion.animate}
                    exit={popoverMotion.exit}
                    className="absolute right-0 top-12 z-[60] w-56 rounded-2xl bg-[var(--surface-floating)] p-1.5 shadow-[var(--shadow-floating)]"
                  >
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
                      onClick={() => setMenuOpen(false)}
                      className="interactive flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                    >
                      {t("myProfile")}
                    </Link>
                    <Link
                      href={`/${locale}/profile/favorites`}
                      onClick={() => setMenuOpen(false)}
                      className="interactive flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                    >
                      {t("saved")}
                    </Link>
                    <Link
                      href={`/${locale}/profile/settings`}
                      onClick={() => setMenuOpen(false)}
                      className="interactive flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                    >
                      <Settings className="h-4 w-4" aria-hidden="true" />
                      {t("settings")}
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setTheme(resolvedTheme === "dark" ? "light" : "dark");
                        setMenuOpen(false);
                      }}
                      className="interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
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
                      onClick={() => {
                        setMenuOpen(false);
                        switchLocale();
                      }}
                      className="interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                    >
                      <Languages className="h-4 w-4" aria-hidden="true" />
                      {t("language")}
                    </button>
                    {!isInstalled && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          void install();
                        }}
                        className="interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-[var(--color-primary)] hover:bg-[var(--color-bg-surface)]"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        {tPwa("installTitle")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        setMenuOpen(false);
                        await clearAllClientCaches(queryClient);
                        void signOut({ redirectUrl: `/${locale}` });
                      }}
                      className="interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      {t("signOut")}
                    </button>
                  </m.div>
                )}
              </AnimatePresence>
            </div>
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

          <Link
            href={`/${locale}/plans/new`}
            prefetch
            className="interactive flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)] md:h-10 md:w-auto md:gap-2 md:px-4"
            aria-label={t("createPlan")}
            title={t("createPlan")}
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span className="hidden text-sm font-semibold md:inline">{t("createPlan")}</span>
          </Link>
        </div>
      </header>
      )}

      <aside className={cn(
        "group fixed inset-y-0 left-0 z-50 hidden w-[var(--layout-sidebar-width-compact)] flex-col overflow-hidden border-r border-[var(--color-border)] bg-[var(--color-bg-page)] px-1 pt-6 transition-[width,padding] duration-300 ease-out motion-reduce:transition-none md:flex min-[1280px]:hover:w-[var(--layout-sidebar-width)] min-[1280px]:focus-within:w-[var(--layout-sidebar-width)] min-[1280px]:group-hover:px-4 min-[1280px]:group-focus-within:px-4",
        isReelsRoute ? "md:top-0" : "md:top-[calc(var(--layout-topbar-height)+env(safe-area-inset-top))]",
      )}>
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
                  <m.span
                    layoutId={motionLevel === "off" ? undefined : "desktop-nav-indicator"}
                    transition={spring.soft}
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
      <PwaInstallModal
        mode={modalMode}
        inAppName={inAppName}
        onOpenChange={(open) => {
          if (!open) setModalMode(null);
        }}
      />
    </>
  );
}
