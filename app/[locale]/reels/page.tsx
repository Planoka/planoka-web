import { Suspense } from "react";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import ReelsPageClient from "@/components/explore/ReelsPageClient";
import { prefetchReelsData } from "@/lib/server-prefetch";
import ReelsLoading from "./loading";

async function ReelsHydratedContent() {
  const queryClient = await prefetchReelsData();
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ReelsPageClient />
    </HydrationBoundary>
  );
}

export default function ReelsPage() {
  return (
    <Suspense fallback={<ReelsLoading />}>
      <ReelsHydratedContent />
    </Suspense>
  );
}
