import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://planoka-web.vercel.app";
  const now = new Date();

  const publicRoutes = [
    "",
    "/fr",
    "/en",
    "/fr/plans",
    "/en/plans",
    "/fr/search",
    "/en/search",
    "/fr/search/discover",
    "/en/search/discover",
    "/fr/privacy",
    "/en/privacy",
    "/fr/terms",
    "/en/terms",
  ];

  return publicRoutes.map((route) => ({
    url: `${appUrl}${route}`,
    lastModified: now,
    changeFrequency: route.includes("plans") || route.includes("search") ? "daily" : "weekly",
    priority: route === "" || route === "/fr" || route === "/en" ? 1 : 0.8,
  }));
}
