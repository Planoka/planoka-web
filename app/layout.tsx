import type { Metadata, Viewport } from "next";
import { Inter, Outfit } from "next/font/google";
import { getLocale } from "next-intl/server";
import { ThemeProviderWrapper } from "@/components/providers/ThemeProviderWrapper";
import { MotionProvider } from "@/components/providers/MotionProvider";
import { ServiceWorkerRegister } from "@/components/providers/ServiceWorkerRegister";
import { PwaSplashScreen } from "@/components/common/PwaSplashScreen";
import { Toaster } from "@/components/ui/sonner";
import "@/app/[locale]/globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://planoka-web.vercel.app";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e8610a" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Planoka — Les meilleurs bons plans au Cameroun",
    template: "%s | Planoka",
  },
  description:
    "Découvrez et partagez les meilleurs bons plans locaux au Cameroun : restaurants, sorties, promotions, services et loisirs.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Planoka",
  },
  other: {
    "mobile-web-app-capable": "yes",
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "default",
    "apple-mobile-web-app-title": "Planoka",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    siteName: "Planoka",
    title: "Planoka — Les meilleurs bons plans au Cameroun",
    description:
      "Découvrez et partagez les meilleurs bons plans locaux au Cameroun : restaurants, sorties, promotions, services et loisirs.",
    images: [
      {
        url: "/icons/icon-512.png",
        width: 512,
        height: 512,
        alt: "Planoka",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Planoka — Les meilleurs bons plans au Cameroun",
    description:
      "Découvrez et partagez les meilleurs bons plans locaux au Cameroun : restaurants, sorties, promotions, services et loisirs.",
    images: ["/icons/icon-512.png"],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let lang = "fr";
  try {
    lang = await getLocale();
  } catch {
    lang = "fr";
  }

  const apiOrigin = (() => {
    try {
      return new URL(
        process.env.NEXT_PUBLIC_API_URL || "https://planoka-api.vercel.app"
      ).origin;
    } catch {
      return "https://planoka-api.vercel.app";
    }
  })();

  return (
    <html
      lang={lang}
      className={`${inter.variable} ${outfit.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <link rel="preconnect" href={apiOrigin} crossOrigin="anonymous" />
        <link rel="dns-prefetch" href={apiOrigin} />
        <link rel="dns-prefetch" href="https://clerk.planoka.app" />
      </head>
      <body className="flex min-h-full flex-col bg-[var(--color-bg-page)] text-[var(--color-text-primary)]">
        <noscript>
          <style>{".landing-reveal{opacity:1!important;transform:none!important}"}</style>
        </noscript>
        <MotionProvider>
          <ThemeProviderWrapper>
            <ServiceWorkerRegister />
            <PwaSplashScreen />
            {children}
            <Toaster />
          </ThemeProviderWrapper>
        </MotionProvider>
      </body>
    </html>
  );
}
