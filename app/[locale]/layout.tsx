import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { frFR, enUS } from "@clerk/localizations";
import { shadcn } from "@clerk/ui/themes";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { AuthSync } from "@/components/providers/AuthSync";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ServiceWorkerRegister } from "@/components/providers/ServiceWorkerRegister";
import { LayoutShell } from "@/components/layout/LayoutShell";
import { InstallPwaBanner } from "@/components/common/InstallPwaBanner";
import { CookieConsent } from "@/components/common/CookieConsent";
import { Toaster } from "@/components/ui/sonner";
import { getClerkPaths } from "@/lib/clerk-paths";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });
  const title = t("title");
  const description = t("description");

  return {
    title: {
      default: title,
      template: "%s | Planoka",
    },
    description,
    alternates: {
      canonical: `/${locale}`,
      languages: {
        fr: "/fr",
        en: "/en",
        "x-default": "/fr",
      },
    },
    openGraph: {
      type: "website",
      locale: locale === "en" ? "en_US" : "fr_CM",
      siteName: "Planoka",
      title,
      description,
      images: [{ url: "/icons/icon-512.png", width: 512, height: 512, alt: "Planoka" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/icons/icon-512.png"],
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  const messages = await getMessages();
  const clerkPaths = getClerkPaths(locale);

  return (
    <ClerkProvider
      dynamic
      localization={
        (locale === "en" ? enUS : frFR) as React.ComponentProps<typeof ClerkProvider>["localization"]
      }
      appearance={{ theme: shadcn }}
      signInUrl={clerkPaths.signIn}
      signUpUrl={clerkPaths.signUp}
      telemetry={{ disabled: true }}
    >
      <NextIntlClientProvider locale={locale} messages={messages}>
        <QueryProvider>
          <AuthSync />
          <ServiceWorkerRegister />
          <LayoutShell locale={locale}>{children}</LayoutShell>
          <InstallPwaBanner />
          <CookieConsent />
          <Toaster />
        </QueryProvider>
      </NextIntlClientProvider>
    </ClerkProvider>
  );
}
