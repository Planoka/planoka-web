import { Suspense } from "react";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import SearchPageClient from "@/components/search/SearchPageClient";
import { prefetchSearchData } from "@/lib/server-prefetch";

export default async function SearchPage() {
  const queryClient = await prefetchSearchData();

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense fallback={<div className="mx-auto max-w-6xl px-3 pt-4 sm:px-6" />}>
        <SearchPageClient />
      </Suspense>
    </HydrationBoundary>
  );
}
