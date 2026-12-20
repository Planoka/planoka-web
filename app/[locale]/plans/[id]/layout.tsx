import type { Metadata } from "next";
import { unwrapApiData } from "@/lib/api";
import { normalizePlan } from "@/lib/api-adapters";
import type { Plan } from "@/types";

function buildCloudinaryOgImage(
  plan: Plan,
  appUrl: string
): {
  url: string;
  width: number;
  height: number;
} {
  if (plan.image_url) {
    if (
      plan.image_url.includes("res.cloudinary.com") &&
      plan.image_url.includes("/image/upload/")
    ) {
      const optimized = plan.image_url.replace(
        "/image/upload/",
        "/image/upload/w_1200,h_630,c_fill,q_auto,f_jpg/"
      );
      return { url: optimized, width: 1200, height: 630 };
    }
    return { url: plan.image_url, width: 1200, height: 630 };
  }

  if (
    plan.video_url &&
    plan.video_url.includes("res.cloudinary.com") &&
    plan.video_url.includes("/video/upload/")
  ) {
    const videoThumb = plan.video_url
      .replace("/video/upload/", "/video/upload/so_0,w_1200,h_630,c_fill,q_auto,f_jpg/")
      .replace(/\.(mp4|webm|mov|m4v)(\?.*)?$/i, ".jpg");
    return { url: videoThumb, width: 1200, height: 630 };
  }

  return {
    url: `${appUrl}/icons/icon-512x512.png`,
    width: 512,
    height: 512,
  };
}

async function fetchPlanForMetadata(id: string): Promise<Plan | null> {
  if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
    const { getPlanById } = await import("@/lib/mock-data");
    return getPlanById(id) ?? null;
  }

  const baseUrl = (
    process.env.PLANOKA_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "https://planoka-api.vercel.app"
  ).replace(/\/+$/, "");

  try {
    const res = await fetch(`${baseUrl}/api/plans/${id}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return normalizePlan(unwrapApiData(json));
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; locale: string }>;
}): Promise<Metadata> {
  const { id, locale } = await params;
  const plan = await fetchPlanForMetadata(id);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://planoka-web.vercel.app";

  if (!plan || !plan.id) {
    return {
      title: "Planoka — Bon plan",
      description: "Découvrez les meilleurs bons plans locaux sur Planoka.",
    };
  }

  const ogUrl = `${appUrl}/${locale}/plans/${id}`;
  const ogTitle = `${plan.titre} | Planoka`;
  const rawDesc = plan.ville ? `${plan.ville} — ${plan.description}` : plan.description;
  const ogDescription =
    rawDesc.length > 155 ? `${rawDesc.substring(0, 152)}...` : rawDesc;
  const ogImg = buildCloudinaryOgImage(plan, appUrl);

  return {
    title: ogTitle,
    description: ogDescription,
    alternates: {
      canonical: ogUrl,
      languages: {
        fr: `${appUrl}/fr/plans/${id}`,
        en: `${appUrl}/en/plans/${id}`,
      },
    },
    openGraph: {
      siteName: "Planoka",
      locale: locale === "en" ? "en_US" : "fr_CM",
      title: ogTitle,
      description: ogDescription,
      url: ogUrl,
      images: [
        {
          url: ogImg.url,
          width: ogImg.width,
          height: ogImg.height,
          alt: plan.titre,
        },
      ],
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: [ogImg.url],
    },
  };
}

export default function PlanDetailLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
