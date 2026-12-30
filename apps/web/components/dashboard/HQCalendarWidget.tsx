"use client";

import { useMemo, useState } from "react";
import type { Task, TaskQuery } from "@mogoj/shared";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTasks } from "@/hooks/useTasks";
import { useUIStore } from "@/store/useUIStore";
import { dayKey, gridRange, groupByDueDay, localDayKey, monthGrid, shiftMonth } from "@/lib/calendarGrid";
import { cn } from "@/lib/utils";
import { PanelAction } from "@/components/shared/PanelAction";
import { TaskCalendarModal } from "@/components/shared/TaskCalendarModal";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_FMT = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" });
const MONTH_YEAR_FMT = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const DAY_FMT = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const PREVIEW = 3;

/** The grid is always six weeks; drop the ones that hold no day of this month. */
function weeksOf<T extends { inMonth: boolean }>(cells: T[]): T[] {
  const last = cells.findLastIndex((c) => c.inMonth);
  return cells.slice(0, Math.ceil((last + 1) / 7) * 7);
}

const isOpen = (t: Task) => t.status !== "done";

/** HQ mini month calendar: due-date dots, a day preview, and an expand into the full calendar. */
export function HQCalendarWidget({ className }: { className?: string }) {
  const now = new Date();
  const [{ year, month }, setMonth] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const todayKey = localDayKey();
  const [selected, setSelected] = useState(todayKey);
  const [expanded, setExpanded] = useState(false);
  const openTaskDetail = useUIStore((s) => s.openTaskDetail);

  const range = gridRange(year, month);
  const { data: tasks } = useTasks({ dueAfter: range.after, dueBefore: range.before } as TaskQuery);
  const byDay = useMemo(() => groupByDueDay((tasks ?? []).filter(isOpen)), [tasks]);
  const selectedTasks = byDay.get(selected) ?? [];

  return (
    <section className={cn("glass flex flex-col rounded-xl p-4", className)}>
      <div className="mb-1.5 flex items-center gap-0.5">
        <h2 className="mr-1 min-w-0 truncate text-base font-semibold tracking-tight">
          {(year === now.getFullYear() ? MONTH_FMT : MONTH_YEAR_FMT).format(new Date(Date.UTC(year, month, 1)))}
        </h2>
        <SmallButton label="Previous month" onClick={() => setMonth(shiftMonth(year, month, -1))}>
          <ChevronLeft className="h-4.5 w-4.5" />
        </SmallButton>
        <SmallButton label="Next month" onClick={() => setMonth(shiftMonth(year, month, 1))}>
          <ChevronRight className="h-4.5 w-4.5" />
        </SmallButton>
        <PanelAction className="ml-auto" onClick={() => setExpanded(true)}>
          Open calendar
        </PanelAction>
      </div>

      <div className="grid grid-cols-7 gap-y-0.5 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} className="pb-1 text-xs text-muted-foreground">
            {d}
          </span>
        ))}
        {weeksOf(monthGrid(year, month)).map((cell) => {
          const dayTasks = byDay.get(cell.key) ?? [];
          const urgent = dayTasks.some((t) => t.priority === "critical" || (t.dueDate && dayKey(t.dueDate) < todayKey));
          const isToday = cell.key === todayKey;
          const isSelected = cell.key === selected;
          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => setSelected(cell.key)}
              aria-pressed={isSelected}
              aria-label={`${cell.key}${dayTasks.length ? `, ${dayTasks.length} due` : ""}`}
              className="group relative flex h-9 max-lg:h-11 items-center justify-center outline-none"
            >
              <span
                className={cn(
                  "flex h-7.5 w-7.5 items-center justify-center rounded-full text-sm font-medium tabular-nums transition-colors duration-(--dur-fast) group-focus-visible:ring-2 group-focus-visible:ring-ring",
                  isToday
                    ? "bg-brand font-semibold text-primary-foreground shadow-[0_0_14px_rgb(124_156_255/0.45)]"
                    : isSelected
                      ? "bg-white/[0.1] text-foreground"
                      : cell.inMonth
                        ? "text-foreground group-hover:bg-white/[0.06]"
                        : "text-muted-foreground/50 group-hover:bg-white/[0.04]",
                )}
              >
                {cell.day}
              </span>
              <span className={cn("absolute bottom-0 h-1 w-1 max-lg:bottom-1 rounded-full", !dayTasks.length && "invisible", urgent ? "bg-prio-critical" : "bg-brand", isToday && "bottom-1 bg-primary-foreground max-lg:bottom-2")} />
            </button>
          );
        })}
      </div>

      {/* Today is the Today panel's job; other days preview here */}
      {selected !== todayKey && (
      <div className="mt-3 border-t border-border pt-3">
        <p className="mb-1 text-sm font-medium">
          {DAY_FMT.format(new Date(`${selected}T12:00:00Z`))}
        </p>
        {selectedTasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing due</p>
        ) : (
          <ul className="-mx-1.5 space-y-0.5">
            {selectedTasks.slice(0, PREVIEW).map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => openTaskDetail(t.id)}
                  className="flex w-full items-center spotlight gap-2.5 rounded-lg px-1.5 py-1.5 text-left text-sm hover:bg-white/[0.04]"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: `var(--prio-${t.priority})` }} />
                  <span className="truncate">{t.title}</span>
                </button>
              </li>
            ))}
            {selectedTasks.length > PREVIEW && (
              <li>
                <button type="button" onClick={() => setExpanded(true)} className="px-1.5 py-1 text-sm font-medium text-brand hover:underline">
                  +{selectedTasks.length - PREVIEW} more
                </button>
              </li>
            )}
          </ul>
        )}
      </div>
      )}

      <TaskCalendarModal open={expanded} onOpenChange={setExpanded} />
    </section>
  );
}

function SmallButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
    >
      {children}
    </button>
  );
}
