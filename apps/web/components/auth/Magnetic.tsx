"use client";

import { useEffect, useRef, type RefObject } from "react";
import { m, useReducedMotion, useSpring, useTransform } from "motion/react";
import { magnetOffset } from "@mogoj/shared";
import { Button, type ButtonProps } from "@/components/shared/Button";
import { SPRING_MAGNET } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Leans towards the mouse as it comes near. `zone` is the still element the distance is measured from;
 * only its child moves, so the pull can't feed back into itself or shift the layout.
 */
function useMagnet(zone: RefObject<HTMLElement | null>, disabled = false) {
  const reduced = useReducedMotion();
  const x = useSpring(0, SPRING_MAGNET);
  const y = useSpring(0, SPRING_MAGNET);

  useEffect(() => {
    const pull = (to: { x: number; y: number }) => {
      x.set(to.x);
      y.set(to.y);
    };
    const rest = () => pull({ x: 0, y: 0 });
    if (reduced || disabled) {
      rest();
      return;
    }
    const onPointer = (e: PointerEvent) => {
      if (!zone.current || e.pointerType === "touch") return;
      // Moves inside Google's iframe never reach this page, so settle on the way in instead of freezing mid-lean.
      if (e.target instanceof HTMLIFrameElement) return rest();
      pull(magnetOffset({ x: e.clientX, y: e.clientY }, zone.current.getBoundingClientRect()));
    };
    const root = document.documentElement;
    document.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("pointerover", onPointer, { passive: true });
    root.addEventListener("pointerleave", rest);
    return () => {
      document.removeEventListener("pointermove", onPointer);
      document.removeEventListener("pointerover", onPointer);
      root.removeEventListener("pointerleave", rest);
    };
  }, [zone, reduced, disabled, x, y]);

  return { x, y };
}

/** Makes whatever it wraps magnetic (Google's own button, which we can't restyle). */
export function Magnetic({ children, className }: { children: React.ReactNode; className?: string }) {
  const zone = useRef<HTMLDivElement>(null);
  const { x, y } = useMagnet(zone);
  return (
    <div ref={zone} className={className}>
      <m.div style={{ x, y }}>{children}</m.div>
    </div>
  );
}

/** The app's Button, magnetic: the label leans a little further than the button, which gives it depth. */
export function MagneticButton({ children, className, ...props }: Omit<ButtonProps, "asChild">) {
  const zone = useRef<HTMLDivElement>(null);
  const { x, y } = useMagnet(zone, props.disabled);
  const labelX = useTransform(x, (v) => v * 0.4);
  const labelY = useTransform(y, (v) => v * 0.4);
  return (
    <div ref={zone}>
      <m.div style={{ x, y }}>
        <Button size="lg" className={cn("spotlight w-full", className)} {...props}>
          <m.span style={{ x: labelX, y: labelY }}>{children}</m.span>
        </Button>
      </m.div>
    </div>
  );
}
