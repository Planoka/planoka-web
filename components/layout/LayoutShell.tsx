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
const HIDE_ALL_PATHS = ["/sign-in", "/sign-up", "/profile/settings", "/profile/edit", "/profile/security", "/search/discover"];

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
  const hideFooter = 
    (pathname.startsWith(`/${locale}/search`) && !pathname.includes("/search/discover")) ||
    (pathname.startsWith(`/${locale}/plans/`) && pathname !== `/${locale}/plans/`);
  const hideTabBar = pathname.startsWith(`/${locale}/plans/`) && pathname !== `/${locale}/plans/`;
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
      <div className="min-w-0 flex-1 lg:pl-64">
        <main
          className={`flex-1 pt-[calc(4rem+env(safe-area-inset-top))] lg:pt-0 ${
            !hideTabBar ? "pb-[calc(76px+env(safe-area-inset-bottom))] lg:pb-0" : ""
          }`}
        >
          <PageTransition pathname={pathname}>{children}</PageTransition>
        </main>
        {!hideFooter && <FooterMinimal />}
      </div>
      {!hideTabBar && <TabBarMobile />}
    </>
  );
}