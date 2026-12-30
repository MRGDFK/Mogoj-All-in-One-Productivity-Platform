import { cn } from "@/lib/utils";
import { getDeadlineDisplay } from "@/lib/deadline";

const COLOR_CLASSES = {
  red: "text-danger-text",
  orange: "text-amber-300",
  green: "text-muted-foreground",
  gray: "text-muted-foreground",
} as const;

/** "30 days late", "Today", "In 5 days". Colour only when it needs attention. */
export function DeadlineBadge({ dueDate, className }: { dueDate: string | null | undefined; className?: string }) {
  const display = getDeadlineDisplay(dueDate);
  if (!display) return null;

  return (
    <span className={cn("inline-flex items-center whitespace-nowrap text-xs font-medium tabular-nums", COLOR_CLASSES[display.color], className)}>
      {display.label}
    </span>
  );
}
