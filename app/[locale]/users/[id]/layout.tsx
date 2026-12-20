import type { Metadata } from "next";
import { unwrapApiData } from "@/lib/api";

interface PublicUserMeta {
  id: string;
  nom: string;
  avatarUrl?: string | null;
  avatar_url?: string | null;
  ville?: string | null;
  _count?: {
    plans?: number;
    followers?: number;
  };
}

function buildProfileOgImage(
  avatarUrl: string | null | undefined,
  appUrl: string
): { url: string; width: number; height: number } {
  if (avatarUrl) {
    if (
      avatarUrl.includes("res.cloudinary.com") &&
      avatarUrl.includes("/image/upload/")
    ) {
      const optimized = avatarUrl.replace(
        "/image/upload/",
        "/image/upload/w_600,h_600,c_fill,g_face,q_auto,f_jpg/"
      );
      return { url: optimized, width: 600, height: 600 };
    }
    return { url: avatarUrl, width: 512, height: 512 };
  }

  return {
    url: `${appUrl}/icons/icon-512.png`,
    width: 512,
    height: 512,
  };
}

async function fetchPublicUserForMetadata(id: string): Promise<PublicUserMeta | null> {
  if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
    const { mockUsers } = await import("@/lib/mock-data");
    const u = mockUsers.find((user) => user.id === id);
    if (!u) return null;
    return {
      id: u.id,
      nom: u.nom,
      avatar_url: u.avatar_url,
      ville: u.ville,
    };
  }

  const baseUrl = (
    process.env.PLANOKA_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "https://planoka-api.vercel.app"
  ).replace(/\/+$/, "");

  try {
    const res = await fetch(`${baseUrl}/api/users/${encodeURIComponent(id)}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return unwrapApiData<PublicUserMeta>(json);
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
  const user = await fetchPublicUserForMetadata(id);
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://planoka-web.vercel.app"
  ).replace(/\/+$/, "");
  const isEn = locale === "en";

  if (!user || !user.id) {
    return {
      title: isEn ? "Creator Profile | Planoka" : "Profil créateur | Planoka",
      description: isEn
        ? "Discover local deals shared on Planoka."
        : "Découvrez les bons plans partagés sur Planoka.",
    };
  }

  const name = user.nom || (isEn ? "Planoka Creator" : "Créateur Planoka");
  const avatar = user.avatarUrl ?? user.avatar_url ?? null;
  const ogImg = buildProfileOgImage(avatar, appUrl);
  const ogUrl = `${appUrl}/${locale}/users/${id}`;
  const ogTitle = `${name} | Planoka`;
  const plansCount = user._count?.plans;
  const details = [
    user.ville,
    typeof plansCount === "number"
      ? isEn
        ? `${plansCount} deals`
        : `${plansCount} bons plans`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const ogDescription = details
    ? isEn
      ? `${name} (${details}) on Planoka.`
      : `${name} (${details}) sur Planoka.`
    : isEn
      ? `Discover ${name}'s local deals on Planoka.`
      : `Découvrez les bons plans de ${name} sur Planoka.`;

  return {
    title: ogTitle,
    description: ogDescription,
    alternates: {
      canonical: ogUrl,
      languages: {
        fr: `${appUrl}/fr/users/${id}`,
        en: `${appUrl}/en/users/${id}`,
      },
    },
    openGraph: {
      siteName: "Planoka",
      locale: isEn ? "en_US" : "fr_CM",
      title: ogTitle,
      description: ogDescription,
      url: ogUrl,
      images: [
        {
          url: ogImg.url,
          width: ogImg.width,
          height: ogImg.height,
          alt: name,
        },
      ],
      type: "profile",
    },
    twitter: {
      card: "summary",
      title: ogTitle,
      description: ogDescription,
      images: [ogImg.url],
    },
  };
}

export default function PublicUserLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
