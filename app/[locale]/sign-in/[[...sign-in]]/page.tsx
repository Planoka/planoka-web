import { SignIn } from "@clerk/nextjs";
import { getClerkPaths } from "@/lib/clerk-paths";

type SignInPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function SignInPage({ params }: SignInPageProps) {
  const { locale } = await params;
  const paths = getClerkPaths(locale);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--color-bg-page)]">
      <SignIn
        routing="path"
        path={paths.signIn}
        signUpUrl={paths.signUp}
        fallbackRedirectUrl={paths.afterSignIn}
        signUpFallbackRedirectUrl={paths.afterSignUp}
      />
    </div>
  );
}
