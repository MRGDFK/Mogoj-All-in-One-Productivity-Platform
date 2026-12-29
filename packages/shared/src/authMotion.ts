import type { z } from "zod";

// How the login and sign-up screens react (web and phone): buttons that lean towards the pointer, and the
// mark's four quadrants, which light up near it and come together as the form is filled in. Pure maths only.

/** A type, not an interface: Reanimated only animates objects it can index by string. */
export type Point = {
  x: number;
  y: number;
};

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MagnetOptions {
  /** How far outside the button the pull begins, in px. */
  reach: number;
  /** The furthest the button moves, in px. */
  maxX: number;
  maxY: number;
}

export const MAGNET: MagnetOptions = { reach: 32, maxX: 12, maxY: 6 };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * How far a button at `box` (its resting place) leans towards `pointer`. The pull fades to nothing at the
 * edge of `reach`, so it never jumps, and it always points at the pointer, so the button can't slide out
 * from under it.
 */
export function magnetOffset(pointer: Point, box: Box, { reach, maxX, maxY }: MagnetOptions = MAGNET): Point {
  const halfW = box.width / 2;
  const halfH = box.height / 2;
  if (!halfW || !halfH) return { x: 0, y: 0 };
  const dx = pointer.x - (box.left + halfW);
  const dy = pointer.y - (box.top + halfH);
  const outside = Math.hypot(Math.max(Math.abs(dx) - halfW, 0), Math.max(Math.abs(dy) - halfH, 0));
  if (outside >= reach) return { x: 0, y: 0 };
  const pull = 1 - outside / reach;
  return {
    x: clamp(dx / halfW, -1, 1) * maxX * pull,
    y: clamp(dy / halfH, -1, 1) * maxY * pull,
  };
}

/** Share of the schema's fields that already pass, 0..1. */
export function formCompleteness<T extends z.ZodRawShape>(schema: z.ZodObject<T>, values: Record<string, unknown>): number {
  const parsed = schema.safeParse(values);
  if (parsed.success) return 1;
  const total = Object.keys(schema.shape).length;
  const invalid = new Set(parsed.error.issues.map((i) => i.path[0]));
  return (total - invalid.size) / total;
}

/** Where each quadrant of the mark sits, as a direction from its centre. */
export const QUADRANTS = {
  projects: { x: -1, y: -1 },
  areas: { x: 1, y: -1 },
  resources: { x: -1, y: 1 },
  archive: { x: 1, y: 1 },
} as const satisfies Record<string, Point>;

export type Quadrant = keyof typeof QUADRANTS;

/** 0..1: how much the pointer (-1..1 on each axis, from the screen's centre) lights a quadrant. */
export function quadrantLight(pointer: Point, quadrant: Point): number {
  return clamp((pointer.x * quadrant.x + pointer.y * quadrant.y) / 2, 0, 1);
}
