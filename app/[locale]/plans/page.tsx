import { Suspense } from "react";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import PlansPageClient from "@/components/feed/PlansPageClient";
import { prefetchPublicPlansData } from "@/lib/server-prefetch";
import PlansLoading from "./loading";

async function PlansHydratedContent() {
  const queryClient = await prefetchPublicPlansData();
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <PlansPageClient />
    </HydrationBoundary>
  );
}

export default function PlansPage() {
  return (
    <Suspense fallback={<PlansLoading />}>
      <PlansHydratedContent />
    </Suspense>
  );
}
