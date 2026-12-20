"use client";

import { useEffect, useState } from "react";

export const ease = {
  standard: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const;

export const dur = {
  micro: 0.12,
  page: 0.2,
  base: 0.24,
  section: 0.5,
  reduced: 0.12,
  exitRatio: 0.7,
} as const;

export function exitDur(entry: number = dur.base): number {
  return Number((entry * dur.exitRatio).toFixed(3));
}

export const spring = {
  soft: { type: "spring", stiffness: 280, damping: 28, mass: 0.9 },
} as const;
export const stagger = 0.05;

export function getPopoverMotion(level: MotionLevel) {
  const reduced = level === "off";
  return {
    initial: reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 },
    animate: reduced
      ? { opacity: 1, transition: { duration: dur.reduced } }
      : { opacity: 1, y: 0, scale: 1, transition: { duration: 0.18, ease: ease.standard } },
    exit: reduced
      ? { opacity: 0, transition: { duration: dur.reduced } }
      : { opacity: 0, y: -4, scale: 0.97, transition: { duration: exitDur(0.18), ease: ease.standard } },
  };
}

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
