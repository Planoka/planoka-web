import { cache } from "react";
import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { unwrapApiData } from "@/lib/api";
import { normalizePlan } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import type { Plan } from "@/types";

type Params = Promise<{ id: string; locale: string }>;

const getPublicPlan = cache(async (id: string): Promise<{ plan: Plan | null; missing: boolean }> => {
  if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
    const { getPlanById } = await import("@/lib/mock-data");
    const plan = getPlanById(id) ?? null;
    return { plan, missing: !plan };
  }

  const baseUrl = (
    process.env.PLANOKA_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "https://planoka-api.vercel.app"
  ).replace(/\/+$/, "");

  try {
    const res = await fetch(`${baseUrl}/api/plans/${encodeURIComponent(id)}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return { plan: null, missing: res.status === 404 };
    return { plan: normalizePlan(unwrapApiData(await res.json())), missing: false };
  } catch {
    return { plan: null, missing: false };
  }
});

function getOgImage(plan: Plan, locale: string): string {
  if (plan.image_url) {
    return plan.image_url.includes("res.cloudinary.com")
      ? plan.image_url.replace("/image/upload/", "/image/upload/w_1200,h_630,c_fill,q_auto,f_jpg/")
      : plan.image_url;
  }
  if (plan.video_url?.includes("res.cloudinary.com") && plan.video_url.includes("/video/upload/")) {
    return plan.video_url
      .replace("/video/upload/", "/video/upload/so_0,w_1200,h_630,c_fill,q_auto,f_jpg/")
      .replace(/\.(mp4|webm|mov|m4v)(\?.*)?$/i, ".jpg");
  }
  return `${SITE_URL}/${locale}/opengraph-image`;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id, locale } = await params;
  const { plan, missing } = await getPublicPlan(id);

  if (!plan?.id) {
    return {
      title: "Bon plan",
      description: "Découvrez les meilleurs bons plans locaux sur Planoka.",
      ...(missing ? { robots: { index: false } } : {}),
    };
  }

  const url = `/${locale}/plans/${id}`;
  const raw = (plan.ville ? `${plan.ville} — ${plan.description}` : plan.description)
    .replace(/\s+/g, " ")
    .trim();
  const description = raw.length > 155 ? `${raw.slice(0, 152)}...` : raw;
  const image = getOgImage(plan, locale);

  return {
    title: plan.titre,
    description,
    alternates: {
      canonical: url,
      languages: { fr: `/fr/plans/${id}`, en: `/en/plans/${id}`, "x-default": `/fr/plans/${id}` },
    },
    openGraph: {
      type: "article",
      url,
      siteName: SITE_NAME,
      locale: locale === "en" ? "en_US" : "fr_CM",
      title: plan.titre,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: plan.titre }],
    },
    twitter: { card: "summary_large_image", title: plan.titre, description, images: [image] },
  };
}

export default async function PlanDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Params;
}) {
  const { id, locale } = await params;
  const { userId } = await auth();
  const { plan } = await getPublicPlan(id);
  const queryClient = new QueryClient();

  if (!userId && plan?.id) {
    queryClient.setQueryData(queryKeys.plans.detail(id), plan);
  }

  const jsonLd = plan?.id && plan.status === "active" && {
    "@context": "https://schema.org",
    "@type": "SocialMediaPosting",
    url: `${SITE_URL}/${locale}/plans/${id}`,
    headline: plan.titre,
    articleBody: plan.description,
    datePublished: plan.created_at,
    image: getOgImage(plan, locale),
    ...(plan.author?.nom ? { author: { "@type": "Person", name: plan.author.nom } } : {}),
    contentLocation: {
      "@type": "Place",
      address: { "@type": "PostalAddress", addressLocality: plan.ville, addressCountry: "CM" },
      ...(plan.latitude != null && plan.longitude != null
        ? { geo: { "@type": "GeoCoordinates", latitude: plan.latitude, longitude: plan.longitude } }
        : {}),
    },
  };

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      {children}
    </HydrationBoundary>
  );
}