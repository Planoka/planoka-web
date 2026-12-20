import { Suspense } from "react";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import PlansPageClient from "@/components/feed/PlansPageClient";
import { prefetchPublicHomeData } from "@/lib/server-prefetch";

export default async function PlansPage() {
  const queryClient = await prefetchPublicHomeData();

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense fallback={<div className="mx-auto max-w-2xl p-4" />}>
        <PlansPageClient />
      </Suspense>
    </HydrationBoundary>
  );
}
