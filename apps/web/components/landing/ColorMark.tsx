"use client";

import { useId } from "react";
import { m, useTransform, type MotionValue } from "motion/react";
import { QUADRANTS, type Quadrant } from "@mogoj/shared";
import { MARK_PATHS, MARK_VIEWBOX } from "@/lib/mogojMarkPaths";
import { APART, LIT_AT_REST, PLACE_ORDER } from "./quadrants";

const TURN: Record<Quadrant, number> = { projects: -5, areas: 6, resources: 4, archive: -4 };

/** The logo at full size, in its own colours. `together` runs from 0 (four loose pieces) to 1 (the whole mark). */
export function ColorMark({
  together,
  apart = APART,
  lit = LIT_AT_REST,
  className,
}: {
  together: MotionValue<number>;
  apart?: number;
  lit?: Quadrant;
  className?: string;
}) {
  const id = useId();
  return (
    <svg viewBox={MARK_VIEWBOX} overflow="visible" aria-hidden className={className}>
      <defs>
        {/* Each piece runs from light graphite at its top left to dark at its bottom right, as in the logo */}
        <linearGradient id={`${id}g`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset=".2" stopColor="var(--graphite-light)" />
          <stop offset="1" stopColor="var(--graphite)" />
        </linearGradient>
        <filter id={`${id}b`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="28" />
        </filter>
      </defs>
      {PLACE_ORDER.map((name) => (
        <Piece key={name} name={name} together={together} apart={apart} lit={lit === name} id={id} />
      ))}
    </svg>
  );
}

function Piece({ name, together, apart, lit, id }: { name: Quadrant; together: MotionValue<number>; apart: number; lit: boolean; id: string }) {
  const at = QUADRANTS[name];
  const x = useTransform(together, (t) => at.x * apart * (1 - t));
  const y = useTransform(together, (t) => at.y * apart * (1 - t));
  const rotate = useTransform(together, (t) => TURN[name] * (1 - t));
  const d = MARK_PATHS[name];
  return (
    <m.g style={{ x, y, rotate }}>
      <path d={d} fill={`url(#${id}g)`} />
      <g opacity={lit ? 1 : 0} className="transition-opacity duration-(--dur-base)">
        <path d={d} fill="var(--brand)" opacity={0.45} filter={`url(#${id}b)`} />
        <path d={d} fill="var(--brand)" />
      </g>
    </m.g>
  );
}
