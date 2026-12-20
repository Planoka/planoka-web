import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { LandingPageClient } from "@/components/landing/LandingPageClient";
import { prefetchPublicHomeData } from "@/lib/server-prefetch";

type HomePageProps = {
  params: Promise<{ locale: string }>;
};

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  const { isAuthenticated } = await auth();

  if (isAuthenticated) {
    redirect(`/${locale}/plans`);
  }

  const queryClient = await prefetchPublicHomeData();

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <LandingPageClient />
    </HydrationBoundary>
  );
}
