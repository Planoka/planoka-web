import type { ImageLoaderProps } from "next/image";

/**
 * Single image optimizer loader:
 * - Cloudinary URLs get f_auto,q_auto,w_<width>,c_limit directly (no /_next/image double-processing).
 * - Local and third-party URLs are returned as-is.
 */
export default function cloudinaryLoader({ src, width, quality }: ImageLoaderProps): string {
  if (!src) return "";

  if (src.includes("res.cloudinary.com") && src.includes("/image/upload/")) {
    const q = quality ? `q_${quality}` : "q_auto:eco";
    const clampedWidth = Math.min(width, 1080);
    if (/\/image\/upload\/[^/]*(f_auto|q_auto|w_\d+)/.test(src)) {
      return src.replace(/w_\d+/, `w_${clampedWidth}`);
    }
    return src.replace(
      "/image/upload/",
      `/image/upload/f_auto,${q},w_${clampedWidth},c_limit/`
    );
  }

  return src;
}
