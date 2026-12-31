"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cropMorphs, findMorphs, pauseFarItems, setMorphNames } from "@/lib/viewMorph";
import { cn } from "@/lib/utils";

interface AnimatedViewSwitchProps {
  /** Which panel is active (0-based) */
  index: number;
  /** One element per view, all always rendered */
  children: React.ReactNode[];
  className?: string;
}

/**
 * Switches between always-mounted views. Items marked `data-morph={id}` in both views travel from
 * their old place to their new one (View Transitions API; styles under "View morph" in globals.css).
 * An item only one of them shows shrinks away or grows in. With no items on screen, or in a browser
 * without the API, the panels slide instead.
 *
 * The track is N×100% wide (N panels of 100/N % each = one viewport each). It jumps to the
 * new view with margin-left and plays the slide as a short transform animation, so the page
 * is laid out once and the slide itself runs on the compositor. No transform is left behind:
 * a transformed ancestor becomes the containing block for position: fixed descendants.
 * overflow-x-clip hides the off-screen panels horizontally only, without
 * clipping vertically, so glows like .breathe-critical aren't cut off.
 * Each panel clips too: a panel wider than its slot (e.g. a table on a phone)
 * would otherwise paint over the visible neighbour.
 */
export function AnimatedViewSwitch({ index, children, className }: AnimatedViewSwitchProps) {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  // The panel on screen. It trails `index` by a moment while the browser captures the old view.
  const [shown, setShown] = useState(index);
  const target = useRef(index);
  const slideFrom = useRef<number | null>(null);
  const endMorph = useRef<(() => void) | null>(null);
  const count = children.length;

  useLayoutEffect(() => {
    if (target.current === index) return;
    target.current = index;
    // Switching again mid-flight drops the first flight and starts from the view it was heading to
    endMorph.current?.();

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = root.current;
    const panels = track.current?.children;
    const from = panels?.[shown];
    const to = panels?.[index];
    const morphs = !still && el && from && to && "startViewTransition" in document ? findMorphs(from, to) : [];
    if (!el || morphs.length === 0) {
      slideFrom.current = still ? null : shown;
      setShown(index);
      return;
    }

    const resume = pauseFarItems(el, morphs);
    let live = true;
    const end = () => {
      if (!live) return;
      live = false;
      resume();
      setMorphNames(morphs, null);
      el.style.removeProperty("view-transition-name");
      if (endMorph.current === end) endMorph.current = null;
    };
    endMorph.current = end;
    el.style.setProperty("view-transition-name", "view-panel");
    setMorphNames(morphs, "from");
    const transition = document.startViewTransition(() => {
      flushSync(() => setShown(target.current));
      if (live) setMorphNames(morphs, "to");
    });
    // Rejects when a newer switch replaces this one or the tab is hidden; the view has still changed
    transition.ready.then(() => cropMorphs(morphs), () => {});
    transition.finished.then(end, end);
  }, [index, shown]);

  useLayoutEffect(() => () => endMorph.current?.(), []);

  useLayoutEffect(() => {
    const el = track.current;
    const from = slideFrom.current;
    slideFrom.current = null;
    if (!el || from === null || from === shown) return;
    // Switching again mid-slide continues from where the track is now
    const now = new DOMMatrixReadOnly(getComputedStyle(el).transform).m41;
    el.getAnimations().forEach((a) => a.cancel());
    el.animate([{ transform: `translateX(${((shown - from) * el.offsetWidth) / count + now}px)` }, { transform: "none" }], {
      duration: 320, // --dur-slow
      easing: "cubic-bezier(0.22, 1, 0.36, 1)", // --ease-soft
    });
  }, [shown, count]);

  return (
    <div ref={root} className={cn("relative w-full overflow-x-clip", className)}>
      <div ref={track} className="flex items-start" style={{ width: `${count * 100}%`, marginLeft: `calc(-${shown} * 100%)` }}>
        {children.map((child, i) => (
          // Inactive panels are hidden from tab order and screen readers but stay mounted
          <div key={i} className="min-w-0 flex-shrink-0 overflow-x-clip [overflow-clip-margin:12px]" style={{ width: `${100 / count}%` }} inert={i !== shown}>
            {child}
          </div>
        ))}
      </div>
    </div>
  );
}
