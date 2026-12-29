"use client";

import { createContext, useContext, useEffect } from "react";
import { m, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import { QUADRANTS, quadrantLight, type Quadrant } from "@mogoj/shared";
import { MotionProvider } from "@/providers/MotionProvider";
import { MARK_PATHS, MARK_VIEWBOX } from "@/lib/mogojMarkPaths";
import { SPRING_STAGE } from "@/lib/motion";

const StageContext = createContext<MotionValue<number> | null>(null);

/** Tells the backdrop how much of the form is ready (0..1): the mark's quadrants close up with it. */
export function useStageProgress(progress: number) {
  const together = useContext(StageContext);
  useEffect(() => {
    together?.set(progress);
  }, [together, progress]);
  useEffect(() => () => together?.set(0), [together]);
}

/**
 * Signed-out screens: the Mogoj mark sits large behind the panel in four loose pieces. They drift and light
 * up towards the pointer (or the focused field, or a tap) and close into the whole mark as the form fills in.
 */
export function AuthStage({ children }: { children: React.ReactNode }) {
  return (
    <MotionProvider>
      <Stage>{children}</Stage>
    </MotionProvider>
  );
}

function Stage({ children }: { children: React.ReactNode }) {
  const x = useSpring(0, SPRING_STAGE);
  const y = useSpring(0, SPRING_STAGE);
  const together = useSpring(0, SPRING_STAGE);

  useEffect(() => {
    const look = (clientX: number, clientY: number) => {
      x.set((clientX / window.innerWidth) * 2 - 1);
      y.set((clientY / window.innerHeight) * 2 - 1);
    };
    const onPointer = (e: PointerEvent) => look(e.clientX, e.clientY);
    // Keyboard users get the same response: the light goes to the field they are in.
    const onFocus = (e: FocusEvent) => {
      if (!(e.target instanceof HTMLElement) || !e.target.matches(":focus-visible")) return;
      const box = e.target.getBoundingClientRect();
      look(box.left, box.top + box.height / 2);
    };
    const rest = () => {
      x.set(0);
      y.set(0);
    };
    const root = document.documentElement;
    document.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("pointerdown", onPointer, { passive: true });
    document.addEventListener("focusin", onFocus);
    root.addEventListener("pointerleave", rest);
    return () => {
      document.removeEventListener("pointermove", onPointer);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("focusin", onFocus);
      root.removeEventListener("pointerleave", rest);
    };
  }, [x, y]);

  return (
    <StageContext.Provider value={together}>
      <div className="relative isolate flex min-h-screen items-center justify-center overflow-clip px-4 py-6">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center">
          <svg viewBox={MARK_VIEWBOX} overflow="visible" className="size-[clamp(460px,76vmin,760px)] shrink-0">
            {(Object.keys(QUADRANTS) as Quadrant[]).map((name) => (
              <Piece key={name} name={name} x={x} y={y} together={together} />
            ))}
          </svg>
        </div>
        {children}
      </div>
    </StageContext.Provider>
  );
}

/** How far each piece sits from its place, how much it turns, and how far it follows the pointer (mark units). */
const LOOSE: Record<Quadrant, { apart: number; turn: number; follow: number }> = {
  projects: { apart: 64, turn: -7, follow: 40 },
  areas: { apart: 52, turn: 9, follow: 24 },
  resources: { apart: 56, turn: 6, follow: 30 },
  archive: { apart: 70, turn: -5, follow: 18 },
};
/** Once whole, the pieces move as one. */
const FOLLOW_WHOLE = 14;

function Piece({
  name,
  x,
  y,
  together,
}: {
  name: Quadrant;
  x: MotionValue<number>;
  y: MotionValue<number>;
  together: MotionValue<number>;
}) {
  const reduced = useReducedMotion();
  const at = QUADRANTS[name];
  const { apart, turn, follow } = LOOSE[name];
  const lit = name === "projects";

  const place = (side: number, pointer: number, whole: number) => {
    const loose = 1 - whole;
    return side * apart * loose + (reduced ? 0 : pointer * (FOLLOW_WHOLE + (follow - FOLLOW_WHOLE) * loose));
  };
  const px = useTransform(() => place(at.x, x.get(), together.get()));
  const py = useTransform(() => place(at.y, y.get(), together.get()));
  const rotate = useTransform(together, (t) => turn * (1 - t));
  // Projects is the lit quadrant of the logo, so it also brightens as the form gets ready.
  const light = useTransform(() => {
    const near = quadrantLight({ x: x.get(), y: y.get() }, at);
    return lit ? 0.08 + near * 0.12 + together.get() * 0.1 : near;
  });

  return (
    <m.g style={{ x: px, y: py, rotate }}>
      <path d={MARK_PATHS[name]} fill="rgb(255 255 255 / 0.025)" stroke="rgb(255 255 255 / 0.07)" strokeWidth={1.5} />
      <m.path
        d={MARK_PATHS[name]}
        fill={lit ? "var(--brand)" : "rgb(255 255 255 / 0.07)"}
        stroke={lit ? "var(--brand)" : "rgb(255 255 255 / 0.22)"}
        strokeWidth={1.5}
        style={{ opacity: light }}
      />
    </m.g>
  );
}
