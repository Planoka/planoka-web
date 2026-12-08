"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function NavigationProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() ?? "";
  const currentUrl = searchKey ? `${pathname}?${searchKey}` : pathname;

  const [clickedFromUrl, setClickedFromUrl] = useState<string | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isNavigating = clickedFromUrl !== null && clickedFromUrl === currentUrl;

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }

      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const hrefAttr = anchor.getAttribute("href");
      if (!hrefAttr || hrefAttr.startsWith("#") || hrefAttr.startsWith("mailto:") || hrefAttr.startsWith("tel:")) {
        return;
      }

      try {
        const dest = new URL(anchor.href, window.location.href);
        if (dest.origin !== window.location.origin) return;
        const destFull = dest.search ? `${dest.pathname}${dest.search}` : dest.pathname;
        if (destFull === currentUrl) return;

        setClickedFromUrl(currentUrl);
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
          setClickedFromUrl(null);
        }, 6000);
      } catch {
        // Ignore malformed URLs
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [currentUrl]);

  if (!isNavigating) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-1 overflow-hidden bg-[var(--color-primary)]/15"
    >
      <div className="h-full w-2/3 animate-[planokaProgress_1.1s_ease-in-out_infinite] rounded-r-full bg-[var(--color-primary)] shadow-[0_0_10px_var(--color-primary)]" />
      <style>{`
        @keyframes planokaProgress {
          0% { transform: translateX(-100%); }
          60% { transform: translateX(65%); }
          100% { transform: translateX(160%); }
        }
      `}</style>
    </div>
  );
}
