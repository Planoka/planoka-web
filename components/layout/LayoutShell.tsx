"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "./Navbar";
import { FooterMinimal } from "./FooterMinimal";
import { TabBarMobile } from "./TabBarMobile";
import { NavigationProgressBar } from "@/components/common/NavigationProgressBar";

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
        <main className="flex-1">{children}</main>
      </>
    );
  }

  if (isHome) {
    return (
      <>
        <Suspense fallback={null}>
          <NavigationProgressBar />
        </Suspense>
        {children}
      </>
    );
  }

  return (
    <>
      <Suspense fallback={null}>
        <NavigationProgressBar />
      </Suspense>
      <Navbar />
      <main
        className={`flex-1 pt-[calc(4rem+env(safe-area-inset-top))] ${
          !hideTabBar ? "pb-[calc(76px+env(safe-area-inset-bottom))] md:pb-0" : ""
        }`}
      >
        {children}
      </main>
      {!hideFooter && <FooterMinimal />}
      {!hideTabBar && <TabBarMobile />}
    </>
  );
}