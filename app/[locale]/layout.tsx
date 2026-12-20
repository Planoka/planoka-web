import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { ClerkProvider } from "@clerk/nextjs";
import { frFR, enUS } from "@clerk/localizations";
import { shadcn } from "@clerk/ui/themes";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { ClerkAuthBridge } from "@/components/providers/ClerkBridge";
import { AuthSync } from "@/components/providers/AuthSync";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ServiceWorkerRegister } from "@/components/providers/ServiceWorkerRegister";
import { LayoutShell } from "@/components/layout/LayoutShell";
import { InstallPwaBanner } from "@/components/common/InstallPwaBanner";
import { CookieConsent } from "@/components/common/CookieConsent";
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
  const cookieStore = await cookies();
  const headerStore = await headers();
  const pathname = headerStore.get("x-pathname") || "";
  const strippedPath = pathname.replace(/^\/(fr|en)(?=\/|$)/, "") || "/";
  const isPurePublicRoute =
    strippedPath === "/" ||
    strippedPath === "/privacy" ||
    strippedPath === "/terms" ||
    strippedPath === "/community-rules" ||
    strippedPath === "/offline";
  const hasClerkSessionCookie =
    cookieStore.has("__session") || cookieStore.has("__client_uat");
  const shouldLoadClerk = !isPurePublicRoute || hasClerkSessionCookie;

  const innerTree = (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <QueryProvider>
        {shouldLoadClerk && <AuthSync />}
        <ServiceWorkerRegister />
        <LayoutShell locale={locale}>{children}</LayoutShell>
        <InstallPwaBanner />
        <CookieConsent />
      </QueryProvider>
    </NextIntlClientProvider>
  );

  if (!shouldLoadClerk) {
    return innerTree;
  }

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
      <ClerkAuthBridge>{innerTree}</ClerkAuthBridge>
    </ClerkProvider>
  );
}
