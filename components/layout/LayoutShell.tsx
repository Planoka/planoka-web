"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Navbar } from "./Navbar";
import { FooterMinimal } from "./FooterMinimal";
import { TabBarMobile } from "./TabBarMobile";
import { NavigationProgressBar } from "@/components/common/NavigationProgressBar";
import { m } from "motion/react";
import { ease, useMotionLevel } from "@/lib/motion";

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
    <div className="overflow-x-clip">
      <m.div
        key={routeKey}
        initial={{ opacity: reduced ? 1 : 0.72, x: reduced ? 0 : 28 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: reduced ? 0.08 : 0.16, ease: ease.standard }}
        style={reduced ? undefined : { willChange: "transform, opacity" }}
      >
        {children}
      </m.div>
    </div>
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
  const router = useRouter();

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
          className={isReels ? "min-h-dvh flex-1 pb-0" : "min-h-[calc(100dvh-var(--layout-topbar-height))] flex-1 pb-[calc(var(--layout-bottom-bar-height)+env(safe-area-inset-bottom))] md:pb-0"}
        >
          <PageTransition pathname={pathname}>{children}</PageTransition>
        </main>
        {!hideFooter && <FooterMinimal />}
      </div>
      <TabBarMobile />
    </>
  );
}