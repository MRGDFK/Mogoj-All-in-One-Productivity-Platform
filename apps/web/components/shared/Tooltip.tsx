"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";

/** Name of an icon-only control, shown beside it. `disabled` renders the control alone, so the tree stays the same. */
export function Tooltip({
  label,
  side = "right",
  disabled = false,
  children,
}: {
  label: string;
  side?: "top" | "right" | "bottom" | "left";
  disabled?: boolean;
  children: React.ReactElement;
}) {
  return (
    <TooltipPrimitive.Provider delayDuration={150} skipDelayDuration={300}>
      <TooltipPrimitive.Root {...(disabled && { open: false })}>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side={side}
            sideOffset={10}
            className="glass-overlay pointer-events-none z-50 rounded-lg px-2.5 py-1.5 text-sm font-medium duration-150 ease-soft animate-in fade-in-0 data-[side=right]:slide-in-from-left-1"
          >
            {label}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
