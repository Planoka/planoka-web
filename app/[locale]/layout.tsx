import type { Metadata } from "next";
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
import { SITE_NAME, SITE_URL } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });
  const title = t("title");
  const description = t("description");

  // Valeurs par défaut uniquement. Pas de canonical ici : il serait hérité
  // par toutes les pages enfants, qui se déclareraient copies de l'accueil.
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      absolute: title,
      template: `%s | ${SITE_NAME}`,
    },
    description,
    openGraph: {
      type: "website",
      locale: locale === "en" ? "en_US" : "fr_CM",
      siteName: SITE_NAME,
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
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
      <ClerkAuthBridge>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <QueryProvider>
            <AuthSync />
            <ServiceWorkerRegister />
            <LayoutShell locale={locale}>{children}</LayoutShell>
            <InstallPwaBanner />
            <CookieConsent />
          </QueryProvider>
        </NextIntlClientProvider>
      </ClerkAuthBridge>
    </ClerkProvider>
  );
}