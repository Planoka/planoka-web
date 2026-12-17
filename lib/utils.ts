import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatDistanceToNow, format } from "date-fns";
import { fr, enUS } from "date-fns/locale";
import type { Locale } from "@/types";

/** Utility pour merge les classes Tailwind */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Formater une date de façon relative (il y a 2h) */
export function formatRelativeDate(date: string, locale: Locale = "fr") {
  return formatDistanceToNow(new Date(date), {
    addSuffix: true,
    locale: locale === "fr" ? fr : enUS,
  });
}

/** Formater une date absolue */
export function formatAbsoluteDate(date: string, locale: Locale = "fr") {
  return format(new Date(date), "d MMM yyyy", {
    locale: locale === "fr" ? fr : enUS,
  });
}

/** Générer l'URL de partage d'un plan */
export function getPlanShareUrl(planId: string, locale: Locale = "fr") {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://planoka-web.vercel.app";
  return `${baseUrl}/${locale}/plans/${planId}`;
}

/** Extraire la couleur d'une catégorie */
export function getCategoryColor(slug: string): string {
  const colors: Record<string, string> = {
    restauration: "#E8610A",
    loisirs: "#7C3AED",
    sorties: "#059669",
    shopping: "#DC2626",
    services: "#2563EB",
    sante: "#DB2777",
    education: "#D97706",
    sport: "#0891B2",
  };
  return colors[slug] || "#6B6B6B";
}

/** Formater la durée d'une vidéo (secondes → MM:SS) */
export function formatVideoDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Optimise une URL image Cloudinary (format/qualité auto, largeur ciblée) */
export function getCloudinaryImageUrl(
  imageUrl?: string | null,
  width = 800,
  crop: "limit" | "fill" = "limit"
): string | undefined {
  if (!imageUrl) return undefined;
  if (imageUrl.includes("res.cloudinary.com") && imageUrl.includes("/image/upload/")) {
    if (/\/image\/upload\/[^/]*(f_auto|q_auto|w_\d+)/.test(imageUrl)) return imageUrl;
    const transform =
      crop === "fill"
        ? `f_auto,q_auto:good,w_${width},h_${width},c_fill,g_auto`
        : `f_auto,q_auto:good,w_${width},c_limit`;
    return imageUrl.replace("/image/upload/", `/image/upload/${transform}/`);
  }
  return imageUrl;
}

/** Optimise une URL vidéo Cloudinary pour le mobile (streaming léger, codec/qualité auto, max 720p) */
export function getCloudinaryVideoUrl(videoUrl?: string | null): string | undefined {
  if (!videoUrl) return undefined;
  if (videoUrl.includes("res.cloudinary.com") && videoUrl.includes("/video/upload/")) {
    const mp4Url = videoUrl
      .replace(
        "/video/upload/",
        videoUrl.includes("/video/upload/f_mp4")
          ? "/video/upload/"
          : "/video/upload/f_mp4,q_auto:good,vc_h264,w_720,c_limit/"
      )
      .replace(/\.(?:m3u8|mp4|mov|webm|mkv|avi|m4v)(\?.*)?$/i, ".mp4$1");
    return mp4Url;
  }
  return videoUrl;
}

export function getPlayableVideoSource(media?: {
  url?: string | null;
  streamUrl?: string | null;
}): string | undefined {
  const sourceUrl = media?.url?.trim();
  if (sourceUrl) {
    if (
      sourceUrl.includes("res.cloudinary.com") &&
      sourceUrl.includes("/video/upload/")
    ) {
      return getCloudinaryVideoUrl(sourceUrl);
    }
    if (!/\.m3u8(?:[?#].*)?$/i.test(sourceUrl)) return sourceUrl;
  }

  const streamUrl = media?.streamUrl?.trim();
  if (streamUrl && !/\.m3u8(?:[?#].*)?$/i.test(streamUrl)) return streamUrl;
  return undefined;
}

/** Extrait automatiquement une miniature JPG de la 1ère frame d'une vidéo Cloudinary */
export function getCloudinaryVideoPoster(videoUrl?: string | null): string | undefined {
  if (!videoUrl) return undefined;
  if (videoUrl.includes("res.cloudinary.com") && videoUrl.includes("/video/upload/")) {
    return videoUrl
      .replace("/video/upload/", "/video/upload/so_0,f_jpg,q_auto,w_720,c_limit/")
      .replace(/\.(m3u8|mp4|mov|webm|mkv|avi|m4v)(\?.*)?$/i, ".jpg$2");
  }
  return undefined;
}

/** Échappe les caractères HTML pour prévenir les injections XSS (ex. marqueurs Leaflet) */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
