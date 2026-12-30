"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface AnimatedViewSwitchProps {
  /** Which panel is active (0-based) */
  index: number;
  /** One element per view, all always rendered */
  children: React.ReactNode[];
  className?: string;
}

/**
 * Horizontal carousel that slides between always-mounted views.
 * The track is N×100% wide (N panels of 100/N % each = one viewport each). It jumps to the
 * new view with margin-left and plays the slide as a short transform animation, so the page
 * is laid out once and the slide itself runs on the compositor. No transform is left behind:
 * a transformed ancestor becomes the containing block for position: fixed descendants.
 * overflow-x-clip hides the off-screen panels horizontally only, without
 * clipping vertically, so glows like .breathe-critical aren't cut off.
 * Each panel clips too: a panel wider than its slot (e.g. a table on a phone)
 * would otherwise paint over the visible neighbour.
 */
export function AnimatedViewSwitch({
  index,
  children,
  className,
}: AnimatedViewSwitchProps) {
  const track = useRef<HTMLDivElement>(null);
  const shown = useRef(index);
  const count = children.length;
  useLayoutEffect(() => {
    const el = track.current;
    const moved = index - shown.current;
    shown.current = index;
    if (!el || !moved || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Switching again mid-slide continues from where the track is now
    const now = new DOMMatrixReadOnly(getComputedStyle(el).transform).m41;
    el.getAnimations().forEach((a) => a.cancel());
    el.animate([{ transform: `translateX(${(moved * el.offsetWidth) / count + now}px)` }, { transform: "none" }], {
      duration: 320, // --dur-slow
      easing: "cubic-bezier(0.22, 1, 0.36, 1)", // --ease-soft
    });
  }, [index, count]);

  return (
    <div className={cn("relative w-full overflow-x-clip", className)}>
      <div ref={track} className="flex items-start" style={{ width: `${count * 100}%`, marginLeft: `calc(-${index} * 100%)` }}>
        {children.map((child, i) => (
          // Inactive panels are hidden from tab order and screen readers but stay mounted
          <div key={i} className="min-w-0 flex-shrink-0 overflow-x-clip [overflow-clip-margin:12px]" style={{ width: `${100 / count}%` }} inert={i !== index}>
            {child}
          </div>
        ))}
      </div>
    </div>
  );
}
