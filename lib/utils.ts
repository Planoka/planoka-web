import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Locale } from "@/types";

/** Utility pour merge les classes Tailwind */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Fuseau horaire de référence Planoka (Cameroun) */
export const PLANOKA_TIME_ZONE = "Africa/Douala";

function resolveIntlLocale(locale: Locale = "fr"): string {
  return locale === "en" ? "en-CM" : "fr-CM";
}

/** Formater une date de façon relative avec Intl.RelativeTimeFormat */
export function formatRelativeDate(date: string, locale: Locale = "fr") {
  const target = new Date(date);
  const diffSeconds = Math.round((target.getTime() - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  const rtf = new Intl.RelativeTimeFormat(resolveIntlLocale(locale), { numeric: "auto" });

  if (absSeconds < 60) return rtf.format(diffSeconds, "second");
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) return rtf.format(diffMinutes, "minute");
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) return rtf.format(diffHours, "hour");
  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 30) return rtf.format(diffDays, "day");
  const diffMonths = Math.round(diffDays / 30);
  if (Math.abs(diffMonths) < 12) return rtf.format(diffMonths, "month");
  return rtf.format(Math.round(diffDays / 365), "year");
}

/** Formater une date absolue dans le fuseau Africa/Douala */
export function formatAbsoluteDate(date: string, locale: Locale = "fr") {
  return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: PLANOKA_TIME_ZONE,
  }).format(new Date(date));
}

/** Formater un nombre avec Intl.NumberFormat */
export function formatNumber(value: number, locale: Locale = "fr") {
  return new Intl.NumberFormat(resolveIntlLocale(locale)).format(value);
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

/** Détecte si l'utilisateur est sur une connexion lente ou en économie de données */
function isLowBandwidthConnection(): boolean {
  if (typeof navigator === "undefined") return false;
  const conn = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === "slow-2g" || conn.effectiveType === "2g" || conn.effectiveType === "3g";
}

/** Optimise une URL image Cloudinary (format/qualité auto, largeur ciblée, économie de données) */
export function getCloudinaryImageUrl(
  imageUrl?: string | null,
  width = 800,
  crop: "limit" | "fill" = "limit",
  quality: "eco" | "good" = "eco"
): string | undefined {
  if (!imageUrl) return undefined;
  if (imageUrl.includes("res.cloudinary.com") && imageUrl.includes("/image/upload/")) {
    if (/\/image\/upload\/[^/]*(f_auto|q_auto|w_\d+)/.test(imageUrl)) return imageUrl;
    const targetWidth = isLowBandwidthConnection() ? Math.min(width, 480) : width;
    const qParam = quality === "good" ? "q_auto:good" : "q_auto:eco";
    const transform =
      crop === "fill"
        ? `f_auto,${qParam},dpr_auto,w_${targetWidth},h_${targetWidth},c_fill,g_auto`
        : `f_auto,${qParam},dpr_auto,w_${targetWidth},c_limit`;
    return imageUrl.replace("/image/upload/", `/image/upload/${transform}/`);
  }
  return imageUrl;
}

/** Optimise une URL vidéo Cloudinary pour le mobile (streaming progressif 480p par défaut sur mobile) */
export function getCloudinaryVideoUrl(videoUrl?: string | null): string | undefined {
  if (!videoUrl) return undefined;
  if (videoUrl.includes("res.cloudinary.com") && videoUrl.includes("/video/upload/")) {
    const isMobile =
      typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
    const width = isMobile || isLowBandwidthConnection() ? "w_480" : "w_720";
    const mp4Url = videoUrl
      .replace(
        "/video/upload/",
        videoUrl.includes("/video/upload/f_mp4")
          ? "/video/upload/"
          : `/video/upload/f_mp4,q_auto:eco,vc_h264,${width},c_limit/`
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
  // Utiliser le streaming HLS adaptatif natif si le navigateur le supporte (Safari/iOS)
  const streamUrl = media?.streamUrl?.trim();
  if (
    streamUrl &&
    /\.m3u8(?:[?#].*)?$/i.test(streamUrl) &&
    typeof document !== "undefined"
  ) {
    const probe = document.createElement("video");
    if (probe.canPlayType("application/vnd.apple.mpegurl")) {
      return streamUrl;
    }
  }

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

  if (streamUrl && !/\.m3u8(?:[?#].*)?$/i.test(streamUrl)) return streamUrl;
  return undefined;
}

/** Extrait automatiquement une miniature JPG légère de la 1ère frame d'une vidéo Cloudinary */
export function getCloudinaryVideoPoster(videoUrl?: string | null): string | undefined {
  if (!videoUrl) return undefined;
  if (videoUrl.includes("res.cloudinary.com") && videoUrl.includes("/video/upload/")) {
    return videoUrl
      .replace("/video/upload/", "/video/upload/so_0,f_jpg,q_auto:eco,w_540,c_limit/")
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

/** Construit un lien WhatsApp sûr (wa.me) à partir d'un numéro saisi */
export function buildWhatsAppUrl(phone?: string | null): string | undefined {
  if (!phone) return undefined;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6 || digits.length > 15) return undefined;
  return `https://wa.me/${digits}`;
}
