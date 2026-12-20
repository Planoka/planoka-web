"use client";

import { useEffect, type ReactNode } from "react";
import { LazyMotion, domAnimation } from "motion/react";

export function MotionProvider({ children }: { children: ReactNode }) {
  // Enable :active pseudo-class on iOS Safari without visual side effects
  useEffect(() => {
    const noop = () => {};
    document.body.addEventListener("touchstart", noop, { passive: true });
    return () => {
      document.body.removeEventListener("touchstart", noop);
    };
  }, []);

  return <LazyMotion features={domAnimation}>{children}</LazyMotion>;
}
