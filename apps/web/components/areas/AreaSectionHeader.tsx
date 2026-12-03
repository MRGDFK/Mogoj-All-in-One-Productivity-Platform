"use client";

import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Section heading over a group of areas. Collapsible when `onToggle` is given (sidebar). */
export function AreaSectionHeader({
  label,
  collapsed = false,
  onToggle,
  className,
}: {
  label: string;
  collapsed?: boolean;
  onToggle?: () => void;
  className?: string;
}) {
  const text = "text-xs font-medium text-muted-foreground";
  if (!onToggle) return <h2 className={cn(text, className)}>{label}</h2>;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={!collapsed}
      className={cn(
        text,
        "flex w-full items-center gap-1 rounded-md transition-colors duration-(--dur-fast) ease-soft hover:text-foreground",
        className,
      )}
    >
      <ChevronRight
        className={cn("h-3 w-3 shrink-0 transition-transform duration-(--dur-fast) ease-soft", !collapsed && "rotate-90")}
        aria-hidden
      />
      <span className="truncate">{label}</span>
    </button>
  );
}
