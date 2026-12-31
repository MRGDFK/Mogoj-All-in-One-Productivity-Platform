"use client";

import { useRef } from "react";
import Image from "next/image";
import { m, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ColorMark } from "./ColorMark";

/** The real HQ screen, tipping upright as it scrolls into view. */
export function HqShot() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const rotateX = useTransform(scrollYProgress, (p) => (reduced ? 0 : 24 * (1 - p)));
  const scale = useTransform(scrollYProgress, (p) => (reduced ? 1 : 0.9 + 0.1 * p));
  return (
    <div ref={ref} className="[perspective:1400px]">
      <m.div style={{ rotateX, scale }} className="overflow-hidden rounded-2xl border border-white/15 shadow-[0_40px_90px_rgb(0_0_0/0.5)]">
        <Image
          src="/landing/hq.webp"
          width={1800}
          height={1125}
          sizes="(min-width: 80rem) 76rem, 100vw"
          alt="Mogoj HQ: today's tasks, project activity, a calendar and active projects on one screen"
          className="h-auto w-full"
        />
      </m.div>
    </div>
  );
}

/** The four pieces coming together as the page ends. */
export function ClosingMark() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end 60%"] });
  const together = useTransform(scrollYProgress, (p) => (reduced ? 1 : p));
  return (
    <div ref={ref} className="mx-auto size-56 sm:size-72">
      <ColorMark together={together} apart={150} className="size-full" />
    </div>
  );
}
