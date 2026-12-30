"use client";

import { BellRing, Check, Clock, FolderKanban, X } from "lucide-react";
import { reminderState, type Task } from "@mogoj/shared";
import { useTasks, useUpdateTaskById } from "@/hooks/useTasks";
import { useNow } from "@/hooks/useNow";
import { useUIStore } from "@/store/useUIStore";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { reminderTime } from "@/components/tasks/ReminderBadge";
import { cn } from "@/lib/utils";

const ACTION =
  "spotlight inline-flex h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3.5 text-xs font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors duration-(--dur-fast) hover:border-white/20";

/**
 * Tasks whose own reminder has rung and that are still open, kept on HQ until done, snoozed or dismissed.
 * Hidden when there are none.
 */
export function RangReminders({ className }: { className?: string }) {
  const { data: tasks } = useTasks();
  const now = useNow();
  const update = useUpdateTaskById();
  const openTaskDetail = useUIStore((s) => s.openTaskDetail);

  const rang = (tasks ?? [])
    .filter((t) => reminderState(t, now) === "rang")
    .sort((a, b) => Date.parse(a.remindAt!) - Date.parse(b.remindAt!));
  if (!rang.length) return null;

  const act = (t: Task, input: { status?: "done"; remindAt?: Date | null }) =>
    update.mutate({ id: t.id, input });

  return (
    <section
      aria-labelledby="rang-heading"
      className={cn("glass rounded-2xl border-brand/30 p-5 sm:p-6", className)}
    >
      <h2 id="rang-heading" className="mb-2 flex items-center gap-2.5 text-lg font-semibold tracking-tight">
        <BellRing className="bell-ring h-5 w-5 text-brand" aria-hidden />
        Reminders
        <span className="text-sm font-medium tabular-nums text-muted-foreground">{rang.length}</span>
      </h2>
      <ul className="divide-y divide-white/[0.06]">
        {rang.map((t) => {
          const place = t.project ?? t.area;
          return (
            <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
              <button
                type="button"
                onClick={() => openTaskDetail(t.id)}
                className="min-w-0 flex-1 basis-56 text-left"
              >
                <p className="truncate text-base font-medium hover:underline hover:underline-offset-4">
                  {t.title}
                </p>
                <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="tabular-nums text-brand">
                    Rang {reminderTime(t.remindAt!, now)}
                  </span>
                  {place && (
                    <span className="flex min-w-0 items-center gap-1">
                      <EntityIcon
                        icon={place.icon}
                        color={place.color}
                        size={12}
                        fallback={t.project ? FolderKanban : undefined}
                      />
                      <span className="truncate">{place.name}</span>
                    </span>
                  )}
                </p>
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => act(t, { status: "done" })}
                  className={cn(ACTION, "text-foreground")}
                >
                  <Check className="h-3.5 w-3.5 text-prio-low" />
                  Done
                </button>
                <button
                  type="button"
                  onClick={() => act(t, { remindAt: new Date(Date.now() + 3_600_000) })}
                  className={cn(ACTION, "text-muted-foreground hover:text-foreground")}
                >
                  <Clock className="h-3.5 w-3.5" />
                  Snooze 1h
                </button>
                <button
                  type="button"
                  aria-label={`Dismiss reminder for ${t.title}`}
                  title="Dismiss"
                  onClick={() => act(t, { remindAt: null })}
                  className={cn(
                    ACTION,
                    "w-9 justify-center px-0 text-muted-foreground hover:text-foreground",
                  )}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
