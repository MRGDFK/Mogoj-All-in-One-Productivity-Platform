"use client";

import { Bell, BellRing } from "lucide-react";
import { reminderState } from "@mogoj/shared";
import { useNow } from "@/hooks/useNow";
import { localDayKey } from "@/lib/calendarGrid";
import { cn, formatDate } from "@/lib/utils";

/** "2:25 PM" today, "Dec 3, 9:00 AM" any other day. */
export function reminderTime(iso: string, now: Date): string {
  const at = new Date(iso);
  return localDayKey(at) === localDayKey(now) ? formatDate(at, "p") : formatDate(at, "MMM d, p");
}

/** A task's own reminder: a quiet bell before it fires, a filled "Rang …" chip after, until done or dismissed. */
export function ReminderBadge({
  task,
  className,
}: {
  task: { remindAt?: string | null; status: string };
  className?: string;
}) {
  const now = useNow();
  const state = reminderState(task, now);
  if (!state || !task.remindAt) return null;
  const time = reminderTime(task.remindAt, now);
  if (state === "upcoming") {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1 text-xs tabular-nums text-brand",
          className,
        )}
        title="Reminder"
      >
        <Bell className="h-3.5 w-3.5" aria-hidden />
        <span className="sr-only">Reminder </span>
        {time}
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border border-brand/40 bg-brand/15 px-2 py-0.5 text-xs font-medium tabular-nums text-brand",
        className,
      )}
    >
      <BellRing className="bell-ring h-3.5 w-3.5" aria-hidden />
      Rang {time}
    </span>
  );
}
