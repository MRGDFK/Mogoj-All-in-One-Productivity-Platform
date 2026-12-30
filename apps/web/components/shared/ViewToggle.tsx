"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { SPRING_GLIDE } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface ViewToggleOption<T extends string> {
  value: T;
  label: string;
  /** Phones show only the icon; without one the label stays. */
  icon?: LucideIcon;
  /** Small count after the label; 0 is left out. */
  badge?: number;
}

interface ViewToggleProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: ViewToggleOption<T>[];
  /** Phones hide labels by default; keep the picked option's, or all of them when they fit. */
  phoneLabels?: "active" | "all";
}

/**
 * Segmented view switcher; the active pill glides between options. It is placed from the group's own
 * offsets, not a layoutId: that measures against the page, so the pill flew in from above or below
 * whenever switching changed the page's height or scroll.
 */
export function ViewToggle<T extends string>({ value, onChange, options, phoneLabels }: ViewToggleProps<T>) {
  const group = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; width: number } | null>(null);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const el = group.current;
    if (!el) return;
    const measure = () => {
      const button = el.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!button) return;
      const next = { x: button.offsetLeft, width: button.offsetWidth };
      setPill((prev) => (prev?.x === next.x && prev.width === next.width ? prev : next));
    };
    measure();
    // Labels hide at phone width and counts load late, both of which move the buttons
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);

  return (
    <div ref={group} className="relative inline-flex items-center rounded-lg border border-border bg-white/[0.03] p-0.5 max-lg:rounded-xl max-lg:p-1">
      {pill && (
        <m.span
          aria-hidden
          data-pill
          className="absolute inset-y-0.5 left-0 rounded-md bg-brand/[0.16] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] max-lg:inset-y-1 max-lg:rounded-lg"
          initial={false}
          animate={pill}
          transition={reduced ? { duration: 0 } : SPRING_GLIDE}
        />
      )}
      {options.map((option) => {
        const Icon = option.icon;
        const active = option.value === value;
        const iconOnly = Boolean(Icon) && phoneLabels !== "all" && !(phoneLabels === "active" && active);
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative flex h-7.5 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 max-lg:h-9 max-lg:rounded-lg text-sm font-medium outline-none transition-colors duration-(--dur-fast) focus-visible:ring-2 focus-visible:ring-ring max-sm:h-10",
              iconOnly && !option.badge && "max-sm:w-10 max-sm:px-0",
              // Until the pill is measured (the server render), the button carries its colour
              active && !pill && "bg-brand/[0.16]",
              active ? "text-brand-soft" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {Icon && <Icon className="relative h-4 w-4" />}
            <span className={cn("relative", iconOnly && "max-sm:sr-only")}>{option.label}</span>
            {Boolean(option.badge) && (
              <span className={cn("relative text-xs tabular-nums", active ? "text-brand-soft/75" : "text-muted-foreground")}>{option.badge}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
