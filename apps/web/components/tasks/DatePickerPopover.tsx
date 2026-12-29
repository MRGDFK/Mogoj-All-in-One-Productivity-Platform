"use client";

import { useState, type ReactNode } from "react";
import {
  AlarmClock,
  Bell,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Repeat,
  X,
} from "lucide-react";
import {
  monthGrid,
  moveReminder,
  recurrenceLabel,
  reminderAt,
  reminderPreset,
  shiftMonth,
  type Recurrence,
  type ReminderPreset,
} from "@mogoj/shared";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/shared/Popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/Select";
import { RepeatPicker } from "@/components/tasks/RepeatPicker";
import { ReminderInput } from "@/components/tasks/ReminderInput";
import { useNotificationPrefs } from "@/hooks/useNotificationPrefs";
import { dayKey, dueDateForDay, localDayKey } from "@/lib/calendarGrid";
import { cn, formatDate } from "@/lib/utils";

export interface DateValue {
  dueDate: string | null;
  remindAt: string | null;
  recurrence: Recurrence | null;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ROUND_BUTTON =
  "spotlight flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors duration-(--dur-fast) hover:border-white/20 hover:text-foreground";

/** What the single date field says when closed: "Tue, Dec 8 · 9:00 AM · Weekly". */
export function dateSummary(v: DateValue): string | null {
  const parts = [
    v.dueDate && formatDate(dueDateForDay(dayKey(v.dueDate)), "EEE, MMM d"),
    v.remindAt && (v.dueDate ? formatDate(v.remindAt, "p") : formatDate(v.remindAt, "MMM d, p")),
    v.recurrence && recurrenceLabel(v.recurrence),
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/**
 * The task's one date field: a month grid with Reminder and Repeat underneath, edited as a draft and saved with ✓.
 * Today wears a brand ring; the picked day is filled.
 */
export function DatePickerPopover({
  value,
  onChange,
  className,
  children,
}: {
  value: DateValue;
  onChange: (next: DateValue) => void;
  className?: string;
  /** A custom trigger (e.g. a row's icon button); defaults to the full date field. */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const summary = dateSummary(value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {children ? (
        <PopoverTrigger asChild>{children}</PopoverTrigger>
      ) : (
        <PopoverTrigger
          aria-label={summary ? `Date: ${summary}. Change` : "Set a date"}
          className={cn(
            "spotlight flex h-8 w-full min-w-0 items-center gap-2 rounded-md border border-border bg-card px-2 text-left text-sm font-medium transition-colors duration-(--dur-fast) hover:border-white/20",
            className,
          )}
        >
          <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className={cn("min-w-0 flex-1 truncate", !summary && "text-muted-foreground")}>
            {summary ?? "No date"}
          </span>
          {value.remindAt && <Bell className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden />}
          {value.recurrence && (
            <Repeat className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          )}
        </PopoverTrigger>
      )}
      <PopoverContent
        className="max-h-(--radix-popover-content-available-height) w-[320px] overflow-y-auto rounded-2xl p-3"
        collisionPadding={8}
        // A dialog's scroll lock would swallow these for a popover outside its box
        onWheel={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
      >
        {open && (
          <PickerBody
            initial={value}
            onCancel={() => setOpen(false)}
            onSave={(next) => {
              setOpen(false);
              onChange(next);
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}

function PickerBody({
  initial,
  onCancel,
  onSave,
}: {
  initial: DateValue;
  onCancel: () => void;
  onSave: (v: DateValue) => void;
}) {
  const { prefs } = useNotificationPrefs();
  const hhmm = prefs.reminderTime;
  const today = localDayKey();
  const [draft, setDraft] = useState(initial);
  const selected = draft.dueDate ? dayKey(draft.dueDate) : null;
  const start = (selected ?? today).split("-").map(Number);
  const [view, setView] = useState({ year: start[0]!, month: start[1]! - 1 });
  const preset: ReminderPreset = reminderPreset(selected, draft.remindAt, hhmm);
  const [customOpen, setCustomOpen] = useState(preset === "custom");
  const reminderTrigger = cn(
    "h-8 w-auto max-w-[150px] gap-1 border-none bg-transparent px-1 text-sm shadow-none",
    draft.remindAt ? "text-brand" : "text-muted-foreground",
  );

  function pickDay(key: string) {
    setDraft((d) => ({
      ...d,
      dueDate: dueDateForDay(key).toISOString(),
      remindAt: moveReminder(selected, key, d.remindAt),
    }));
  }

  function pickPreset(p: ReminderPreset) {
    setCustomOpen(p === "custom");
    if (p === "custom") return;
    setDraft((d) => ({
      ...d,
      remindAt: p === "none" || !selected ? null : reminderAt(selected, p, hhmm).toISOString(),
    }));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Cancel" onClick={onCancel} className={ROUND_BUTTON}>
          <X className="h-4 w-4" />
        </button>
        <h2 className="flex-1 text-sm font-medium">Date</h2>
        <button
          type="button"
          aria-label="Save date"
          onClick={() => onSave(draft)}
          className={cn(
            ROUND_BUTTON,
            "border-brand/40 bg-brand/15 text-brand hover:border-brand/70 hover:text-brand",
          )}
        >
          <Check className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center gap-1 pl-1">
        <h3 className="flex-1 text-base font-semibold" aria-live="polite">
          {formatDate(new Date(view.year, view.month, 1), "MMMM yyyy")}
        </h3>
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => setView((v) => shiftMonth(v.year, v.month, -1))}
          className={ROUND_BUTTON}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => setView((v) => shiftMonth(v.year, v.month, 1))}
          className={ROUND_BUTTON}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} aria-hidden className="pb-1 text-[11px] text-muted-foreground">
            {d}
          </span>
        ))}
        {monthGrid(view.year, view.month).map((c) => {
          const isSel = c.key === selected;
          const isToday = c.key === today;
          return (
            <button
              key={c.key}
              type="button"
              aria-pressed={isSel}
              aria-current={isToday ? "date" : undefined}
              aria-label={
                formatDate(dueDateForDay(c.key), "EEEE, MMMM d") + (isToday ? ", today" : "")
              }
              onClick={() => pickDay(c.key)}
              className={cn(
                "mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm tabular-nums transition-[background-color,color,box-shadow] duration-(--dur-fast) ease-soft",
                !c.inMonth && "text-muted-foreground/45",
                !isSel && "hover:bg-white/[0.07]",
                isToday && !isSel && "font-semibold text-brand ring-1 ring-brand/70 ring-inset",
                isSel &&
                  "bg-brand font-semibold text-primary-foreground shadow-[0_2px_10px_rgb(124_156_255/0.35)]",
              )}
            >
              {c.day}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col rounded-xl border border-white/10 bg-black/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        <div className="flex items-center gap-3 px-3 py-2">
          <AlarmClock
            className={cn(
              "h-4 w-4 shrink-0",
              draft.remindAt ? "text-brand" : "text-muted-foreground",
            )}
          />
          <span className={cn("flex-1 text-sm", draft.remindAt && "text-brand")}>Reminder</span>
          <Select
            value={customOpen ? "custom" : preset}
            onValueChange={(p) => pickPreset(p as ReminderPreset)}
          >
            <SelectTrigger aria-label="Reminder" className={reminderTrigger}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              <SelectItem value="onDay" disabled={!selected}>
                On the day ({hhmm})
              </SelectItem>
              <SelectItem value="dayBefore" disabled={!selected}>
                1 day early ({hhmm})
              </SelectItem>
              <SelectItem value="custom">Custom time…</SelectItem>
            </SelectContent>
          </Select>
          {draft.remindAt && (
            <button
              type="button"
              aria-label="Remove reminder"
              onClick={() => pickPreset("none")}
              className="-mr-1 flex h-7 w-7 items-center justify-center rounded-full text-brand transition-colors duration-(--dur-fast) hover:bg-white/[0.07]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {customOpen && (
          <div className="px-3 pb-2 pl-10">
            <ReminderInput
              value={draft.remindAt}
              onChange={(iso) => setDraft((d) => ({ ...d, remindAt: iso }))}
            />
          </div>
        )}
        <div className="mx-3 h-px bg-white/[0.06]" />
        <div className="flex items-center gap-3 px-3 py-2">
          <Repeat
            className={cn(
              "h-4 w-4 shrink-0",
              draft.recurrence ? "text-foreground" : "text-muted-foreground",
            )}
          />
          <span className="flex-1 text-sm">Repeat</span>
          <div className="max-w-[170px]">
            <RepeatPicker
              value={draft.recurrence}
              onChange={(recurrence) => setDraft((d) => ({ ...d, recurrence }))}
              className="h-8 w-auto gap-1 border-none bg-transparent px-1 text-sm text-muted-foreground shadow-none"
            />
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSave({ dueDate: null, remindAt: null, recurrence: null })}
        className="mx-auto rounded-md px-3 py-1 text-sm font-medium text-destructive transition-colors duration-(--dur-fast) hover:bg-destructive/10"
      >
        Clear
      </button>
    </div>
  );
}
