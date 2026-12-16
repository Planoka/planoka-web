import type { MouseEvent } from "react";

export const FEED_REFRESH_EVENT = "planoka:feed-refresh";

export function handleHomeIconClick(event: MouseEvent<HTMLAnchorElement>, isHomeRoute: boolean) {
  if (!isHomeRoute || typeof window === "undefined") return;

  event.preventDefault();
  if (window.scrollY > 0) {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
    return;
  }

  window.dispatchEvent(new Event(FEED_REFRESH_EVENT));
}
