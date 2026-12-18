import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { AuthSync } from "@/components/providers/AuthSync";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ServiceWorkerRegister } from "@/components/providers/ServiceWorkerRegister";
import { LayoutShell } from "@/components/layout/LayoutShell";
import { InstallPwaBanner } from "@/components/common/InstallPwaBanner";
import { CookieConsent } from "@/components/common/CookieConsent";
import { getClerkPaths } from "@/lib/clerk-paths";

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
      appearance={{
        theme: shadcn,
        layout: { unsafe_disableDevelopmentModeWarnings: true },
      }}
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
        </QueryProvider>
      </NextIntlClientProvider>
    </ClerkProvider>
  );
}
