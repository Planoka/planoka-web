import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { AuthSync } from "@/components/providers/AuthSync";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { LenisProvider } from "@/components/providers/LenisProvider";
import { ServiceWorkerRegister } from "@/components/providers/ServiceWorkerRegister";
import { LayoutShell } from "@/components/layout/LayoutShell";
import { InstallPwaBanner } from "@/components/common/InstallPwaBanner";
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
      appearance={{ theme: shadcn }}
      signInUrl={clerkPaths.signIn}
      signUpUrl={clerkPaths.signUp}
    >
      <NextIntlClientProvider locale={locale} messages={messages}>
        <QueryProvider>
          <LenisProvider>
            <AuthSync />
            <ServiceWorkerRegister />
            <LayoutShell locale={locale}>{children}</LayoutShell>
            <InstallPwaBanner />
          </LenisProvider>
        </QueryProvider>
      </NextIntlClientProvider>
    </ClerkProvider>
  );
}
