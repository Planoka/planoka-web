import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import PlansPageClient from "@/components/feed/PlansPageClient";
import { prefetchPublicPlansData } from "@/lib/server-prefetch";
import { buildPageMetadata } from "@/lib/seo";
import PlansLoading from "./loading";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "landing.redesign" });

  return buildPageMetadata({
    locale,
    path: "/plans",
    title: `${t("discoverTitle")} ${t("discoverHighlight")}`.replace(/\.$/, ""),
    description: t("discoverDescription"),
  });
}

async function PlansHydratedContent() {
  const queryClient = await prefetchPublicPlansData();
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <PlansPageClient />
    </HydrationBoundary>
  );
}

export default async function PlansPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "landing.redesign" });

  return (
    <>
      <h1 className="sr-only">{`${t("discoverTitle")} ${t("discoverHighlight")}`}</h1>
      <Suspense fallback={<PlansLoading />}>
        <PlansHydratedContent />
      </Suspense>
    </>
  );
}