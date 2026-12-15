"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  id?: string;
};

export function LandingReveal({ children, className, delay = 0, id }: RevealProps) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={
        reduceMotion
          ? { duration: 0 }
          : {
              type: "spring",
              stiffness: 110,
              damping: 20,
              mass: 0.8,
              delay,
            }
      }
      className={className}
      id={id}
    >
      {children}
    </motion.div>
  );
}

type AnimatedWordsProps = {
  text: string;
  className?: string;
  delay?: number;
};

export function AnimatedWords({ text, className, delay = 0 }: AnimatedWordsProps) {
  const reduceMotion = useReducedMotion();

  return (
    <span className={className}>
      {text.split(" ").map((word, index) => (
        <motion.span
          key={`${word}-${index}`}
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : {
                  type: "spring",
                  stiffness: 150,
                  damping: 18,
                  mass: 0.7,
                  delay: delay + index * 0.065,
                }
          }
          className="inline-block mr-[0.25em]"
        >
          {word}
        </motion.span>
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
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      animate={reduceMotion ? undefined : { y: [0, -distance, 0] }}
      transition={
        reduceMotion
          ? { duration: 0 }
          : { duration, delay, repeat: Infinity, ease: "easeInOut" }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

type LandingPulseProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

export function LandingPulse({ children, className, delay = 0 }: LandingPulseProps) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      animate={reduceMotion ? undefined : { scale: [1, 1.018, 1] }}
      transition={
        reduceMotion
          ? { duration: 0 }
          : { duration: 4.2, delay, repeat: Infinity, ease: "easeInOut" }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}
