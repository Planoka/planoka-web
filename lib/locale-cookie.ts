import type { Locale } from "@/i18n";

const LOCALE_COOKIE_NAME = "NEXT_LOCALE";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function setLocaleCookie(locale: Locale): void {
  if (typeof document === "undefined") return;
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
  document.documentElement.lang = locale;
}

export function negotiateBrowserLocale(
  languages: readonly string[] | undefined,
  supported: readonly Locale[] = ["fr", "en"],
  fallback: Locale = "fr"
): Locale {
  if (!languages || languages.length === 0) return fallback;
  for (const raw of languages) {
    const base = raw.toLowerCase().split("-")[0] as Locale;
    if (supported.includes(base)) {
      return base;
    }
  }
  return fallback;
}
