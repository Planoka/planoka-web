import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://planoka-web.vercel.app";

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/fr",
          "/en",
          "/fr/plans",
          "/en/plans",
          "/fr/search",
          "/en/search",
          "/fr/explore",
          "/en/explore",
          "/fr/reels",
          "/en/reels",
        ],
        disallow: [
          "/fr/profile",
          "/en/profile",
          "/fr/notifications",
          "/en/notifications",
          "/fr/onboarding",
          "/en/onboarding",
          "/fr/sign-in",
          "/en/sign-in",
          "/fr/sign-up",
          "/en/sign-up",
          "/fr/plans/new",
          "/en/plans/new",
        ],
      },
    ],
    sitemap: `${appUrl}/sitemap.xml`,
  };
}
