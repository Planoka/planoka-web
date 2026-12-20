"use client";

import { AnimatePresence, m } from "motion/react";
import type { Plan } from "@/types";
import { PlanCard } from "@/components/plans/PlanCard";
import { dur, ease, exitDur, useMotionLevel } from "@/lib/motion";

type PlanGridProps = {
  plans: Plan[];
  columns?: 2 | 3 | 4;
  isLoading?: boolean;
};

export function PlanGrid({ plans, columns = 3, isLoading = false }: PlanGridProps) {
  const motionLevel = useMotionLevel();
  const reduced = motionLevel === "off";
  const gridClass = {
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
  };

  return (
    <AnimatePresence mode="wait">
      {isLoading ? (
        <m.div
          key="plan-grid-skeleton"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: reduced ? dur.reduced : dur.micro } }}
          exit={{ opacity: 0, transition: { duration: reduced ? dur.reduced : exitDur(dur.micro) } }}
          className={`grid gap-4 ${gridClass[columns]}`}
        >
          {Array.from({ length: columns * 2 }).map((_, i) => (
            <div
              key={i}
              className="h-[340px] animate-pulse rounded-2xl bg-[var(--color-bg-surface)]"
            />
          ))}
        </m.div>
      ) : (
        <m.div
          key="plan-grid-content"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: reduced ? dur.reduced : dur.base } }}
          exit={{ opacity: 0, transition: { duration: reduced ? dur.reduced : exitDur(dur.base) } }}
          className={`grid gap-4 ${gridClass[columns]}`}
        >
          <AnimatePresence initial={false}>
            {plans.map((plan) => (
              <m.div
                key={plan.id}
                layout={motionLevel === "full" ? "position" : false}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: { duration: reduced ? dur.reduced : dur.base, ease: ease.standard },
                }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: dur.reduced } }
                    : { opacity: 0, scale: 0.97, transition: { duration: exitDur(dur.base) } }
                }
              >
                <PlanCard plan={plan} />
              </m.div>
            ))}
          </AnimatePresence>
        </m.div>
      )}
    </AnimatePresence>
  );
}
