"use client";

import Link from "next/link";
import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { Plus, ArrowLeft, Bell, User } from "lucide-react";
import { Show, SignInButton, SignUpButton, UserButton, useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { getClerkPaths } from "@/lib/clerk-paths";
import { cn } from "@/lib/utils";
import { useStore } from "@/store/useStore";
import { useEffect, useState } from "react";

const navLinks = [
  { key: "home", href: "/" },
  { key: "explore", href: "/search" },
  { key: "favorites", href: "/profile/favorites" },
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
  const activePendingHref =
    pendingNav && pendingNav.from === pathname ? pendingNav.href : null;

  useEffect(() => {
    initNotifications();
  }, [initNotifications]);

  useEffect(() => {
    const handleUserPreviewClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const preview = target.closest(
        ".cl-userPreview, [class*='userPreview'], [class*='userButton-popover-userPreview'], [data-localization-key='userButton.popover.userPreview']"
      );
      if (preview) {
        router.push(`/${locale}/profile`);
      }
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

  return (
    <header className="fixed inset-x-0 top-0 z-50 w-full transform-gpu border-b border-[var(--color-border)] bg-[var(--color-bg-card)]/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
        {/* Logo and optional Back Button */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
          {!isTopLevel && (
            <button
              onClick={() => {
                if (typeof window !== "undefined" && window.history.length > 1) {
                  router.back();
                } else {
                  router.push(homeDestination);
                }
              }}
              className="mr-1 flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)]"
              aria-label={t("back")}
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <Link href={homeDestination} className="flex items-center gap-2.5">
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

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => {
            const href = link.href === "/" ? homeDestination : `/${locale}${link.href}`;
            const isCurrentPath = link.href === "/"
              ? pathname === `/${locale}` ||
                pathname === `/${locale}/` ||
                pathname === `/${locale}/plans` ||
                pathname === `/${locale}/plans/`
              : pathname.startsWith(`/${locale}${link.href}`);
            const isActive = activePendingHref
              ? activePendingHref === href
              : isCurrentPath;
            return (
              <Link
                key={link.key}
                href={href}
                prefetch={true}
                onClick={() => {
                  if (!isCurrentPath) {
                    setPendingNav({ from: pathname, href });
                  }
                }}
                className={cn(
                  "relative rounded-full px-4 py-2 text-sm font-medium transition-all active:scale-95",
                  isActive
                    ? "text-[var(--color-primary)] font-semibold"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-primary-light)] hover:text-[var(--color-primary)]",
                )}
              >
                {t(link.key)}
                {isActive && (
                  <span className="absolute inset-x-1 -bottom-0.5 h-0.5 rounded-full bg-[var(--color-primary)] transition-all" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right section */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Show when="signed-in">
            <Link
              href={`/${locale}/notifications`}
              prefetch={true}
              onClick={() => setPendingNav({ from: pathname, href: `/${locale}/notifications` })}
              className={cn(
                "relative flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-all hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)] active:scale-90",
                (activePendingHref === `/${locale}/notifications` ||
                  pathname.startsWith(`/${locale}/notifications`)) &&
                  "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
              )}
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute right-2 top-2 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-red-500 ring-2 ring-[var(--color-bg-card)]" />
              )}
            </Link>
            <Link
              href={`/${locale}/plans/new`}
              prefetch={true}
              onClick={() => setPendingNav({ from: pathname, href: `/${locale}/plans/new` })}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white transition-all hover:brightness-90 active:scale-95"
            >
              <Plus className="h-4 w-4" />
              {t("addPlan")}
            </Link>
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
                  label="Mon profil"
                  labelIcon={<User className="h-4 w-4" />}
                  href={`/${locale}/profile`}
                />
              </UserButton.MenuItems>
            </UserButton>
          </Show>

          <Show when="signed-out">
            <div className="flex items-center gap-2">
              <SignInButton mode="redirect" fallbackRedirectUrl={paths.afterSignIn} signUpFallbackRedirectUrl={paths.afterSignUp}>
                <Button variant="ghost" size="sm" className="px-2.5 text-xs sm:px-3 sm:text-sm">
                  {t("signIn")}
                </Button>
              </SignInButton>
              <SignUpButton mode="redirect" fallbackRedirectUrl={paths.afterSignUp} signInFallbackRedirectUrl={paths.afterSignIn}>
                <Button size="sm" className="hidden bg-[var(--color-primary)] text-white hover:brightness-90 sm:inline-flex">
                  {t("signUp")}
                </Button>
              </SignUpButton>
            </div>
          </Show>
        </div>
      </div>
    </header>
  );
}
