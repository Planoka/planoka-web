"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "./Navbar";
import { FooterMinimal } from "./FooterMinimal";
import { TabBarMobile } from "./TabBarMobile";
import { NavigationProgressBar } from "@/components/common/NavigationProgressBar";
import { AnimatePresence, m } from "motion/react";
import { dur, ease, useMotionLevel } from "@/lib/motion";

function PageTransition({
  pathname,
  children,
}: {
  pathname: string;
  children: React.ReactNode;
}) {
  const motionLevel = useMotionLevel();
  const routeKey = pathname.replace(/^\/(fr|en)(?=\/|$)/, "") || "/";
  const reduced = motionLevel === "off";

  return (
    <AnimatePresence mode="sync" initial={false}>
      <m.div
        key={routeKey}
        initial={{ opacity: 0, y: reduced ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduced ? 0 : -8 }}
        transition={{ duration: reduced ? dur.micro : 0.2, ease: ease.standard }}
      >
        {children}
      </m.div>
    </AnimatePresence>
  );
}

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

  const hideAll = isPathMatch(pathname, [...HIDE_NAV_PATHS, ...HIDE_ALL_PATHS], locale);
  const isReels = pathname.startsWith(`/${locale}/reels`);
  const hideFooter =
    pathname.startsWith(`/${locale}/search`) ||
    pathname.startsWith(`/${locale}/explore`) ||
    pathname.startsWith(`/${locale}/reels`) ||
    (pathname.startsWith(`/${locale}/plans/`) && pathname !== `/${locale}/plans/`);
  const isHome = pathname === `/${locale}` || pathname === `/${locale}/`;

  if (hideAll) {
    return (
      <>
        <Suspense fallback={null}>
          <NavigationProgressBar />
        </Suspense>
        <main className="flex-1">
          <PageTransition pathname={pathname}>{children}</PageTransition>
        </main>
      </>
    );
  }

  if (isHome) {
    return (
      <>
        <Suspense fallback={null}>
          <NavigationProgressBar />
        </Suspense>
        <PageTransition pathname={pathname}>{children}</PageTransition>
      </>
    );
  }

  return (
    <>
      <Suspense fallback={null}>
        <NavigationProgressBar />
      </Suspense>
      <Navbar />
      <div className="min-w-0 flex-1 md:pl-[var(--layout-sidebar-width-compact)] min-[1280px]:pl-[var(--layout-sidebar-width)]">
        <main
          className={`min-h-[calc(100dvh-var(--layout-topbar-height))] flex-1 ${isReels ? "pb-0" : "pb-[calc(var(--layout-bottom-bar-height)+env(safe-area-inset-bottom))] md:pb-0"}`}
        >
          <PageTransition pathname={pathname}>{children}</PageTransition>
        </main>
        {!hideFooter && <FooterMinimal />}
      </div>
      <TabBarMobile />
    </>
  );
}