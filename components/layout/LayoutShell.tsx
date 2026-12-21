"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Navbar } from "./Navbar";
import { FooterMinimal } from "./FooterMinimal";
import { TabBarMobile } from "./TabBarMobile";
import { PendingPlanRetryBanner } from "@/components/plans/PendingPlanRetryBanner";
import { ConsentGateModal } from "@/components/legal/ConsentGateModal";
import { PushSoftPromptSheet } from "@/components/notifications/PushSoftPromptSheet";

const HIDE_NAV_PATHS = ["/onboarding"];
const HIDE_ALL_PATHS = ["/sign-in", "/sign-up"];

function isPathMatch(pathname: string, patterns: string[], locale: string): boolean {
  return patterns.some(
    (p) =>
      pathname === `/${locale}${p}` ||
      pathname.startsWith(`/${locale}${p}/`) ||
      pathname === `${p}` ||
      pathname.startsWith(`${p}/`)
  );
}

export function LayoutShell({ children, locale }: { children: React.ReactNode; locale: string }) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const isProtectedMedia = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      return (
        el.tagName === "IMG" ||
        el.tagName === "VIDEO" ||
        Boolean(el.closest("[data-protect-media]"))
      );
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (isProtectedMedia(e.target)) {
        e.preventDefault();
      }
    };

    const handleDragStart = (e: DragEvent) => {
      if (isProtectedMedia(e.target)) {
        e.preventDefault();
      }
    };

    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("dragstart", handleDragStart);
    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("dragstart", handleDragStart);
    };
  }, []);

  useEffect(() => {
    const coreRoutes = [
      `/${locale}/plans`,
      `/${locale}/explore`,
      `/${locale}/reels`,
      `/${locale}/search`,
      `/${locale}/profile`,
      `/${locale}/notifications`,
      `/${locale}/plans/new`,
    ];
    const timer = window.setTimeout(() => {
      for (const route of coreRoutes) {
        router.prefetch(route);
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [locale, router]);

  const hideAll = isPathMatch(pathname, [...HIDE_NAV_PATHS, ...HIDE_ALL_PATHS], locale);
  const isReels = pathname.startsWith(`/${locale}/reels`);
  const hideFooter =
    pathname.startsWith(`/${locale}/search`) ||
    pathname.startsWith(`/${locale}/explore`) ||
    pathname.startsWith(`/${locale}/map`) ||
    pathname.startsWith(`/${locale}/reels`) ||
    pathname.startsWith(`/${locale}/notifications`) ||
    pathname.startsWith(`/${locale}/profile`) ||
    pathname.startsWith(`/${locale}/users`) ||
    (pathname.startsWith(`/${locale}/plans/`) && pathname !== `/${locale}/plans/`);
  const isHome = pathname === `/${locale}` || pathname === `/${locale}/`;

  if (hideAll) {
    return <main className="flex-1">{children}</main>;
  }

  if (isHome) {
    return <>{children}</>;
  }

  return (
    <>
      <Navbar />
      <div className="min-w-0 flex-1 md:pl-[var(--layout-sidebar-width-compact)] min-[1280px]:pl-[var(--layout-sidebar-width)]">
        <main
          className={isReels ? "min-h-dvh flex-1 pb-0" : "min-h-[calc(100dvh-var(--layout-topbar-height))] flex-1 pb-[calc(var(--layout-bottom-bar-height)+env(safe-area-inset-bottom))] md:pb-0"}
        >
          {!isReels && (
            <div className="px-3 sm:px-6">
              <PendingPlanRetryBanner />
            </div>
          )}
          {children}
        </main>
        {!hideFooter && <FooterMinimal />}
      </div>
      <TabBarMobile />
      <ConsentGateModal />
      <PushSoftPromptSheet />
    </>
  );
}