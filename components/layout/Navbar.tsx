"use client";

import Link from "next/link";
import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Clapperboard,
  Compass,
  Heart,
  Home,
  Plus,
  User,
} from "lucide-react";
import { Show, SignInButton, SignUpButton, UserButton, useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { getClerkPaths } from "@/lib/clerk-paths";
import { cn } from "@/lib/utils";
import { handleHomeIconClick } from "@/lib/home-navigation";
import { useStore } from "@/store/useStore";
import { useEffect, useState } from "react";

const navLinks = [
  { key: "home", href: "/", icon: Home },
  { key: "explore", href: "/search", icon: Compass },
  { key: "reels", href: "/search/discover", icon: Clapperboard },
  { key: "favorites", href: "/profile/favorites", icon: Heart },
] as const;

export function Navbar() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const paths = getClerkPaths(locale);
  const homeDestination = isSignedIn ? `/${locale}/plans` : `/${locale}`;
  const unreadCount = useStore((s) => s.unreadNotificationsCount);
  const initNotifications = useStore((s) => s.initNotifications);
  const [pendingNav, setPendingNav] = useState<{ from: string; href: string } | null>(null);
  const activePendingHref = pendingNav?.from === pathname ? pendingNav.href : null;

  useEffect(() => {
    initNotifications();
  }, [initNotifications]);

  useEffect(() => {
    const handleUserPreviewClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const preview = target.closest(
        ".cl-userPreview, [class*='userPreview'], [class*='userButton-popover-userPreview'], [data-localization-key='userButton.popover.userPreview']"
      );
      if (preview) router.push(`/${locale}/profile`);
    };

    document.addEventListener("click", handleUserPreviewClick);
    return () => document.removeEventListener("click", handleUserPreviewClick);
  }, [router, locale]);

  const isTopLevel =
    pathname === `/${locale}` ||
    pathname === `/${locale}/` ||
    pathname.startsWith(`/${locale}/search`) ||
    pathname.startsWith(`/${locale}/plans`) ||
    pathname === `/${locale}/profile` ||
    pathname === `/${locale}/profile/` ||
    pathname === `/${locale}/profile/favorites`;

  const notificationLink = (
    <Link
      href={`/${locale}/notifications`}
      prefetch
      onClick={() => setPendingNav({ from: pathname, href: `/${locale}/notifications` })}
      className={cn(
        "relative flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)]",
        pathname.startsWith(`/${locale}/notifications`) &&
          "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
      )}
      aria-label={locale === "en" ? "Notifications" : "Notifications"}
      aria-current={pathname.startsWith(`/${locale}/notifications`) ? "page" : undefined}
    >
      <Bell className="h-5 w-5" />
      {unreadCount > 0 && (
        <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-[var(--color-bg-card)]" />
      )}
    </Link>
  );

  const userButton = (
    <UserButton
      appearance={{
        elements: {
          avatarBox: "w-8 h-8 rounded-full ring-2 ring-[var(--color-primary)]/20",
          userPreview: "cursor-pointer hover:opacity-80 transition-opacity",
        },
      }}
    >
      <UserButton.MenuItems>
        <UserButton.Link
          label={locale === "en" ? "My profile" : "Mon profil"}
          labelIcon={<User className="h-4 w-4" />}
          href={`/${locale}/profile`}
        />
      </UserButton.MenuItems>
    </UserButton>
  );

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-[var(--color-border)] bg-[var(--color-bg-card)]/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-1">
            {!isTopLevel && (
              <button
                onClick={() => {
                  if (typeof window !== "undefined" && window.history.length > 1) {
                    router.back();
                  } else {
                    router.push(homeDestination);
                  }
                }}
                className="mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)]"
                aria-label={t("back")}
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <Link href={homeDestination} className="flex items-center">
              <Image
                src="/icons/logo.png"
                alt="Planoka"
                width={90}
                height={32}
                style={{ width: 90, height: "auto" }}
                priority
              />
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <Show when="signed-in">
              {notificationLink}
              {userButton}
            </Show>
            <Show when="signed-out">
              <SignInButton
                mode="redirect"
                fallbackRedirectUrl={paths.afterSignIn}
                signUpFallbackRedirectUrl={paths.afterSignUp}
              >
                <Button variant="ghost" size="sm" className="px-2.5 text-xs sm:px-3 sm:text-sm">
                  {t("signIn")}
                </Button>
              </SignInButton>
              <SignUpButton
                mode="redirect"
                fallbackRedirectUrl={paths.afterSignUp}
                signInFallbackRedirectUrl={paths.afterSignIn}
              >
                <Button size="sm" className="bg-[var(--color-primary)] text-white hover:brightness-90">
                  {t("signUp")}
                </Button>
              </SignUpButton>
            </Show>
          </div>
        </div>
      </header>

      <aside className="fixed inset-y-0 left-0 z-50 hidden w-64 flex-col border-r border-[var(--color-border)] bg-[var(--color-bg-card)] px-4 py-6 lg:flex">
        <Link href={homeDestination} className="mb-9 flex items-center px-3">
          <Image
            src="/icons/logo.png"
            alt="Planoka"
            width={110}
            height={40}
            style={{ width: 110, height: "auto" }}
            priority
          />
        </Link>

        <nav className="flex flex-1 flex-col gap-2" aria-label="Main navigation">
          {navLinks.map((link) => {
            const href = link.href === "/" ? homeDestination : `/${locale}${link.href}`;
            const isCurrentPath =
              link.key === "home"
                ? pathname === `/${locale}` ||
                  pathname === `/${locale}/` ||
                  pathname === `/${locale}/plans` ||
                  pathname === `/${locale}/plans/`
                : link.key === "reels"
                  ? pathname === `/${locale}/search/discover`
                  : link.key === "explore"
                    ? pathname.startsWith(`/${locale}/search`) &&
                      !pathname.startsWith(`/${locale}/search/discover`)
                    : pathname.startsWith(`/${locale}${link.href}`);
            const isActive = activePendingHref ? activePendingHref === href : isCurrentPath;
            const Icon = link.icon;

            return (
              <Link
                key={link.key}
                href={href}
                prefetch
                onClick={(event) => {
                  if (link.key === "home") {
                    handleHomeIconClick(event, isCurrentPath);
                  }
                  if (!isCurrentPath) setPendingNav({ from: pathname, href });
                }}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-12 items-center gap-4 rounded-xl px-4 text-sm text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)]",
                  isActive && "bg-[var(--color-primary-light)] font-semibold text-[var(--color-primary)]"
                )}
              >
                <Icon className="h-5 w-5 shrink-0" strokeWidth={isActive ? 2.5 : 2} />
                <span>{t(link.key)}</span>
              </Link>
            );
          })}

          <Show when="signed-in">
            <Link
              href={`/${locale}/plans/new`}
              prefetch
              onClick={() =>
                setPendingNav({ from: pathname, href: `/${locale}/plans/new` })
              }
              className="mt-2 flex min-h-12 items-center gap-4 rounded-xl bg-[var(--color-primary)] px-4 text-sm font-semibold text-white transition-colors hover:brightness-90"
            >
              <Plus className="h-5 w-5 shrink-0" />
              <span>{t("addPlan")}</span>
            </Link>
          </Show>
        </nav>

        <div className="mt-6 flex items-center justify-between border-t border-[var(--color-border)] pt-5">
          <Show when="signed-in">
            {notificationLink}
            {userButton}
          </Show>
          <Show when="signed-out">
            <div className="flex w-full flex-col gap-2">
              <SignInButton
                mode="redirect"
                fallbackRedirectUrl={paths.afterSignIn}
                signUpFallbackRedirectUrl={paths.afterSignUp}
              >
                <Button variant="ghost" className="w-full">
                  {t("signIn")}
                </Button>
              </SignInButton>
              <SignUpButton
                mode="redirect"
                fallbackRedirectUrl={paths.afterSignUp}
                signInFallbackRedirectUrl={paths.afterSignIn}
              >
                <Button className="w-full bg-[var(--color-primary)] text-white hover:brightness-90">
                  {t("signUp")}
                </Button>
              </SignUpButton>
            </div>
          </Show>
        </div>
      </aside>
    </>
  );
}
