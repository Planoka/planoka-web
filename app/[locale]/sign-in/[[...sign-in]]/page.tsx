import { SignIn } from "@clerk/nextjs";
import { getClerkPaths } from "@/lib/clerk-paths";
import { AuthShell, planokaClerkAppearance } from "@/components/auth/AuthShell";

type SignInPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function SignInPage({ params }: SignInPageProps) {
  const { locale } = await params;
  const paths = getClerkPaths(locale);

  return (
    <AuthShell locale={locale} mode="sign-in">
      <SignIn
        routing="path"
        path={paths.signIn}
        signUpUrl={paths.signUp}
        fallbackRedirectUrl={paths.afterSignIn}
        signUpFallbackRedirectUrl={paths.afterSignUp}
        appearance={planokaClerkAppearance}
      />
    </AuthShell>
  );
}
