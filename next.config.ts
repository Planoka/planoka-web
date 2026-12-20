import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import bundleAnalyzer from "@next/bundle-analyzer";

const withNextIntl = createNextIntlPlugin("./i18n.ts");
const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const appHost = (() => {
  try {
    return process.env.NEXT_PUBLIC_APP_URL
      ? new URL(process.env.NEXT_PUBLIC_APP_URL).host
      : null;
  } catch {
    return null;
  }
})();

const apiServerUrl = (
  process.env.NEXT_PUBLIC_API_URL || "https://planoka-api.vercel.app"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  productionBrowserSourceMaps: false,
  images: {
    loader: "custom",
    loaderFile: "./lib/cloudinary-loader.ts",
    deviceSizes: [480, 720, 1080],
    imageSizes: [64, 128, 256, 384],
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "img.clerk.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "images.clerk.dev",
      },
    ],
  },

  experimental: {
    optimizePackageImports: ["lucide-react", "date-fns", "motion", "radix-ui"],
    serverActions: {
      allowedOrigins: Array.from(
        new Set(["localhost:3000", "planoka-web.vercel.app", ...(appHost ? [appHost] : [])])
      ),
    },
  },

  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Service-Worker-Allowed",
            value: "/",
          },
        ],
      },
      {
        source: "/manifest.json",
        headers: [
          {
            key: "Content-Type",
            value: "application/manifest+json; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [
          {
            key: "Content-Type",
            value: "application/manifest+json; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://clerk.planoka.app https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com https://storage.googleapis.com",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https:",
              "media-src 'self' blob: https://res.cloudinary.com",
              "font-src 'self' data: https:",
              `connect-src 'self' ${apiServerUrl} https://api.cloudinary.com https://res.cloudinary.com https://clerk.planoka.app https://*.clerk.accounts.dev https://*.clerk.com https://*.tile.openstreetmap.org${process.env.NODE_ENV === "development" ? " http://localhost:* ws://localhost:*" : ""}`,
              "worker-src 'self' blob:",
              "frame-src 'self' https://clerk.planoka.app https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com",
              "frame-ancestors 'none'",
              "object-src 'none'",
              "base-uri 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },

  async rewrites() {
    return [];
  },

  turbopack: {
    root: process.cwd(),
  },
};

export default withBundleAnalyzer(withNextIntl(nextConfig));
