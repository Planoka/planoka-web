import { Suspense } from "react";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import ExplorePageClient from "@/components/explore/ExplorePageClient";
import { prefetchExploreData } from "@/lib/server-prefetch";
import ExploreLoading from "./loading";

async function ExploreHydratedContent() {
  const queryClient = await prefetchExploreData();
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ExplorePageClient />
    </HydrationBoundary>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<ExploreLoading />}>
      <ExploreHydratedContent />
    </Suspense>
  );
}
