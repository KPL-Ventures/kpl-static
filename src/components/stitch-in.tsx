"use client";

import { motion, steps, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

const TAGS = { h1: motion.h1, h2: motion.h2, p: motion.p };

// a line sewn in left to right: three steps of clip and fade
export function StitchIn({
  as = "p",
  delay,
  className,
  hidden,
  children,
}: {
  as?: keyof typeof TAGS;
  delay: number;
  className?: string;
  hidden?: boolean;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const Tag = TAGS[as];
  return (
    <Tag
      className={className}
      aria-hidden={hidden}
      initial={{ opacity: 0, clipPath: "inset(0 100% 0 0)" }}
      animate={{ opacity: 1, clipPath: "inset(0 0% 0 0)" }}
      transition={reduce ? { duration: 0 } : { duration: 0.36, delay: delay / 1000, ease: steps(3) }}
    >
      {children}
    </Tag>
  );
}
