"use client";

import type { CSSProperties, ReactNode } from "react";
import { m } from "motion/react";
import { dur, ease, spring, stagger, useMotionLevel, useMotionVisibility } from "@/lib/motion";

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  id?: string;
};

export function LandingReveal({ children, className, delay = 0, id }: RevealProps) {
  const motionLevel = useMotionLevel();
  const reduceMotion = motionLevel === "off";

  return (
    <m.div
      initial={reduceMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={
        reduceMotion
          ? { duration: dur.micro }
          : {
              duration: dur.section,
              ease: ease.standard,
              delay,
            }
      }
      className={`landing-reveal ${className ?? ""}`}
      id={id}
    >
      {children}
    </m.div>
  );
}

type AnimatedWordsProps = {
  text: string;
  className?: string;
  delay?: number;
};

export function AnimatedWords({ text, className, delay = 0 }: AnimatedWordsProps) {
  const motionLevel = useMotionLevel();
  const reduceMotion = motionLevel === "off";

  return (
    <span className={className}>
      {text.split(" ").map((word, index) => (
        <m.span
          key={`${word}-${index}`}
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reduceMotion
              ? { duration: dur.micro }
              : {
                  ...spring.soft,
                  delay: delay + index * stagger,
                }
          }
          aria-hidden="true"
          className="landing-animated-word inline-block"
          style={{ animationDelay: `${delay + index * stagger}s` }}
        >
          {index > 0 ? " " : null}{word}
        </m.span>
      ))}
    </span>
  );
}

type LandingFloatProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  distance?: number;
  duration?: number;
};

export function LandingFloat({
  children,
  className,
  delay = 0,
  distance = 6,
  duration = 5.5,
}: LandingFloatProps) {
  const motionLevel = useMotionLevel();
  const { ref, isVisible } = useMotionVisibility<HTMLDivElement>();

  return (
    <m.div
      ref={ref}
      className={`landing-float ${motionLevel === "full" && isVisible ? "landing-motion-active" : ""} ${className ?? ""}`}
      style={
        {
          "--float-distance": `${distance}px`,
          "--float-duration": `${duration}s`,
          "--float-delay": `${delay}s`,
        } as CSSProperties
      }
    >
      {children}
    </m.div>
  );
}

type LandingPulseProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

export function LandingPulse({ children, className, delay = 0 }: LandingPulseProps) {
  const motionLevel = useMotionLevel();
  const { ref, isVisible } = useMotionVisibility<HTMLDivElement>();

  return (
    <m.div
      ref={ref}
      className={`landing-pulse ${motionLevel === "full" && isVisible ? "landing-motion-active" : ""} ${className ?? ""}`}
      style={{ "--pulse-delay": `${delay}s` } as CSSProperties}
    >
      {children}
    </m.div>
  );
}
