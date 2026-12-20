import { Suspense } from "react";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import ReelsPageClient from "@/components/explore/ReelsPageClient";
import { prefetchReelsData } from "@/lib/server-prefetch";
import { Loader2 } from "lucide-react";

export default async function ReelsPage() {
  const queryClient = await prefetchReelsData();

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense
        fallback={
          <div className="flex h-[calc(100dvh-var(--layout-bottom-bar-height)-env(safe-area-inset-bottom))] w-full items-center justify-center bg-black md:h-dvh">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary)]" />
          </div>
        }
      >
        <ReelsPageClient />
      </Suspense>
    </HydrationBoundary>
  );
}
