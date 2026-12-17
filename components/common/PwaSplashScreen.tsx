"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

/**
 * Splash screen natif affiché brièvement au lancement en mode standalone (ou 1er chargement)
 * puis fondu proprement pour une transition fluide vers l'app.
 */
export function PwaSplashScreen() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    const alreadyShown = window.sessionStorage.getItem("planoka_splash_shown") === "1";
    return isStandalone && !alreadyShown;
  });
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    window.sessionStorage.setItem("planoka_splash_shown", "1");
    const fadeTimer = window.setTimeout(() => setFading(true), 420);
    const hideTimer = window.setTimeout(() => setVisible(false), 700);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[var(--color-bg-page)] transition-opacity duration-300 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="relative flex flex-col items-center gap-5">
        <div className="relative flex h-24 w-24 items-center justify-center rounded-[28px] bg-[#e8610a] shadow-[0_18px_45px_-12px_rgba(232,97,10,0.55)] ring-1 ring-black/5">
          <Image
            src="/icons/icon-192.png"
            alt="Planoka"
            width={72}
            height={72}
            priority
            className="h-16 w-16 rounded-2xl object-contain"
          />
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <span className="font-[var(--font-outfit)] text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
            Planoka
          </span>
          <span className="h-1 w-10 overflow-hidden rounded-full bg-[var(--color-border)]">
            <span className="block h-full w-1/2 animate-[pulse_1s_ease-in-out_infinite] rounded-full bg-[#e8610a]" />
          </span>
        </div>
      </div>
    </div>
  );
}
