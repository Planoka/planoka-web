"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { m } from "motion/react";
import { dur, ease, useMotionLevel } from "@/lib/motion";

export default function LocaleTemplate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const motionLevel = useMotionLevel();
  const reduced = motionLevel === "off";
  const routeKey = pathname.replace(/^\/(fr|en)(?=\/|$)/, "") || "/";

  return (
    <m.div
      key={routeKey}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{
        duration: reduced ? dur.reduced : dur.page,
        ease: ease.standard,
      }}
    >
      {children}
    </m.div>
  );
}
