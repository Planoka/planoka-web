import { Suspense } from "react";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import ExplorePageClient from "@/components/explore/ExplorePageClient";
import { prefetchExploreData } from "@/lib/server-prefetch";
import { Loader2 } from "lucide-react";

export default async function ExplorePage() {
  const queryClient = await prefetchExploreData();

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense
        fallback={
          <div className="flex h-[calc(100dvh-140px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full items-center justify-center bg-[var(--color-bg-page)] md:h-[calc(100dvh-64px)]">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary)]" />
          </div>
        }
      >
        <ExplorePageClient />
      </Suspense>
    </HydrationBoundary>
  );
}
