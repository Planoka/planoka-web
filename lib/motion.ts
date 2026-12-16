"use client";

import { useEffect, useState } from "react";

export const ease = {
  standard: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const;

export const dur = { micro: 0.15, base: 0.28, section: 0.6 } as const;
export const spring = {
  soft: { type: "spring", stiffness: 260, damping: 28, mass: 0.9 },
} as const;
export const stagger = 0.07;

export type MotionLevel = "full" | "lite" | "off";

type NavigatorWithCapabilities = Navigator & {
  connection?: {
    saveData?: boolean;
    addEventListener?: (type: "change", listener: () => void) => void;
    removeEventListener?: (type: "change", listener: () => void) => void;
  };
  deviceMemory?: number;
};

function getMotionLevel(): MotionLevel {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "off";
  const nav = navigator as NavigatorWithCapabilities;
  if (
    nav.connection?.saveData ||
    (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4) ||
    (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 4)
  ) {
    return "lite";
  }
  return "full";
}

export function useMotionLevel(): MotionLevel {
  const [level, setLevel] = useState<MotionLevel>("full");

  useEffect(() => {
    const update = () => setLevel(getMotionLevel());
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as NavigatorWithCapabilities).connection;
    update();
    media.addEventListener("change", update);
    connection?.addEventListener?.("change", update);
    return () => {
      media.removeEventListener("change", update);
      connection?.removeEventListener?.("change", update);
    };
  }, []);

  return level;
}

export function useMotionVisibility<T extends HTMLElement>() {
  const [ref, setRef] = useState<T | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isPageVisible, setIsPageVisible] = useState(true);

  useEffect(() => {
    const updateVisibility = () => setIsPageVisible(document.visibilityState === "visible");
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  useEffect(() => {
    if (!ref) return;
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting), {
      threshold: 0.01,
    });
    observer.observe(ref);
    return () => observer.disconnect();
  }, [ref]);

  return { ref: setRef, isVisible: isVisible && isPageVisible };
}
