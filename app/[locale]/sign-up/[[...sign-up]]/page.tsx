import { SignUp } from "@clerk/nextjs";
import { getClerkPaths } from "@/lib/clerk-paths";
import { AuthShell, planokaClerkAppearance } from "@/components/auth/AuthShell";
import { SignUpConsentGate } from "@/components/auth/SignUpConsentGate";

type SignUpPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function SignUpPage({ params }: SignUpPageProps) {
  const { locale } = await params;
  const paths = getClerkPaths(locale);

  return (
    <AuthShell locale={locale} mode="sign-up">
      <SignUpConsentGate locale={locale}>
        <SignUp
          routing="path"
          path={paths.signUp}
          signInUrl={paths.signIn}
          fallbackRedirectUrl={paths.afterSignUp}
          signInFallbackRedirectUrl={paths.afterSignIn}
          appearance={planokaClerkAppearance}
        />
      </SignUpConsentGate>
    </AuthShell>
  );
}
