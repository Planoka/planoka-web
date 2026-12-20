import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import createMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";
import { getClerkPaths, getLocaleFromPathname } from "./lib/clerk-paths";
import { locales, defaultLocale } from "./i18n";

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  localePrefix: "always",
  localeDetection: true,
});

const isProtectedRoute = createRouteMatcher([
  "/:locale/plans/new(.*)",
  "/:locale/plans/:id/edit(.*)",
  "/:locale/profile(.*)",
  "/:locale/notifications(.*)",
  "/:locale/onboarding(.*)",
]);

const PUBLIC_STATIC_PREFIXES = ["/icons/", "/images/", "/_next/"];
const PUBLIC_STATIC_EXACT = new Set([
  "/manifest.json",
  "/manifest.webmanifest",
  "/sw.js",
  "/favicon.ico",
  "/robots.txt",
  "/sitemap.xml",
]);

export default clerkMiddleware(
  async (auth, req) => {
    const { pathname } = req.nextUrl;
    if (
      PUBLIC_STATIC_EXACT.has(pathname) ||
      PUBLIC_STATIC_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
      pathname === "/api" ||
      pathname.startsWith("/api/")
    ) {
      return NextResponse.next();
    }

    const { userId } = await auth();

    // Protect private routes
    if (isProtectedRoute(req) && !userId) {
      const locale = getLocaleFromPathname(req.nextUrl.pathname);
      const signInUrl = new URL(`/${locale}/sign-in`, req.url);
      signInUrl.searchParams.set("redirect_url", `${req.nextUrl.pathname}${req.nextUrl.search}`);
      return NextResponse.redirect(signInUrl);
    }

    // Redirect authenticated users away from auth pages directly to feed
    if (userId && (req.nextUrl.pathname.includes("/sign-in") || req.nextUrl.pathname.includes("/sign-up"))) {
      const locale = getLocaleFromPathname(req.nextUrl.pathname);
      return NextResponse.redirect(new URL(`/${locale}/plans`, req.url));
    }

    const res = intlMiddleware(req);
    res.headers.set("x-pathname", pathname);
    return res;
  },
  (req) => {
    const locale = getLocaleFromPathname(req.nextUrl.pathname);
    const paths = getClerkPaths(locale);
    return {
      signInUrl: paths.signIn,
      signUpUrl: paths.signUp,
      afterSignInUrl: paths.afterSignIn,
      afterSignUpUrl: paths.afterSignUp,
    };
  }
);

export const config = {
  matcher: [
    "/((?!_next|icons|images|manifest\\.json|manifest\\.webmanifest|sw\\.js|favicon\\.ico|robots\\.txt|sitemap\\.xml|[^?]*\\.(?:html?|css|js|json|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|xml|txt)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/:path*",
  ],
};
