import { Suspense } from "react";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import SearchPageClient from "@/components/search/SearchPageClient";
import { prefetchSearchData } from "@/lib/server-prefetch";
import SearchLoading from "./loading";

async function SearchHydratedContent() {
  const queryClient = await prefetchSearchData();
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SearchPageClient />
    </HydrationBoundary>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchLoading />}>
      <SearchHydratedContent />
    </Suspense>
  );
}
