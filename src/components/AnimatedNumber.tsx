"use client";

import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";
import { fmtMoney } from "@/lib/accounts";

/**
 * Money figure that counts up once on mount (Magic UI number-ticker
 * pattern, kept quiet: 600ms, one easing curve, no loop). Renders the
 * final value immediately when the user prefers reduced motion.
 */
export default function AnimatedMoney({
  value,
  currency,
}: {
  value: number;
  currency: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) {
      el.textContent = fmtMoney(value, currency);
      return;
    }
    const controls = animate(0, value, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        el.textContent = fmtMoney(v, currency);
      },
    });
    return () => controls.stop();
  }, [value, currency, reduce]);

  return <span ref={ref}>{fmtMoney(value, currency)}</span>;
}
