import { z } from "zod";

/**
 * How a task repeats. When a task with a rule is completed, the API creates the next one
 * (`nextInstance`) and moves the rule onto it.
 * basis "due": a fixed schedule ("every Monday"); "done": counted from the day it was finished.
 */
export const recurrenceSchema = z.object({
  freq: z.enum(["daily", "weekly", "monthly", "yearly"]),
  interval: z.number().int().min(1).max(365).default(1),
  /** weekly only: 0 = Sunday … 6 = Saturday */
  weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
  /** monthly/yearly: the day of the month to come back to after a short month (set on first repeat) */
  monthDay: z.number().int().min(1).max(31).optional(),
  basis: z.enum(["due", "done"]).default("due"),
});
export type Recurrence = z.infer<typeof recurrenceSchema>;

const DAY_MS = 86_400_000;
const noon = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d, 12));
const toNoon = (d: Date) => noon(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY_MS);
const sortedDays = (days: number[]) => [...new Set(days)].sort((a, b) => a - b);

function addMonths(d: Date, n: number, monthDay: number) {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + n;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return noon(y, m, Math.min(monthDay, last));
}

function step(rule: Recurrence, from: Date, monthDay: number): Date {
  switch (rule.freq) {
    case "daily":
      return addDays(from, rule.interval);
    case "weekly": {
      if (!rule.weekdays?.length) return addDays(from, 7 * rule.interval);
      const days = sortedDays(rule.weekdays);
      const wd = from.getUTCDay();
      const later = days.find((d) => d > wd);
      // Weeks start on Sunday: the rest of this week first, else the first listed day `interval` weeks on.
      return later !== undefined ? addDays(from, later - wd) : addDays(from, 7 * rule.interval - wd + days[0]!);
    }
    case "monthly":
      return addMonths(from, rule.interval, monthDay);
    case "yearly":
      return addMonths(from, 12 * rule.interval, monthDay);
  }
}

/**
 * The next copy's due date (noon UTC) and the rule it carries.
 * shortcut: the completion day is taken in UTC (the API has no user timezone); add one if users far from UTC see off-by-one days.
 */
export function nextInstance(rule: Recurrence, due: Date | null, doneAt: Date): { dueDate: Date; rule: Recurrence } {
  const doneDay = toNoon(doneAt);
  const anchor = rule.basis === "done" || !due ? doneDay : toNoon(due);
  const monthDay = rule.monthDay ?? anchor.getUTCDate();
  const keepsDay = (rule.freq === "monthly" || rule.freq === "yearly") && rule.basis === "due";
  let next = step(rule, anchor, monthDay);
  // A fixed schedule finished late skips the dates already behind us.
  while (next <= doneDay) next = step(rule, next, monthDay);
  return { dueDate: next, rule: keepsDay ? { ...rule, monthDay } : rule };
}

/** The next copy's reminder: same offset from its due day (or from its own day when there was no due date). */
export function shiftReminder(remindAt: Date, oldDue: Date | null, newDue: Date): Date {
  const from = oldDue ? toNoon(oldDue) : toNoon(remindAt);
  return new Date(remindAt.getTime() + (newDue.getTime() - from.getTime()));
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const EVERY = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", yearly: "Yearly" } as const;
const UNIT = { daily: "day", weekly: "week", monthly: "month", yearly: "year" } as const;

export function recurrenceLabel(rule: Recurrence): string {
  const every = rule.interval === 1 ? EVERY[rule.freq] : `Every ${rule.interval} ${UNIT[rule.freq]}s`;
  let base = every;
  if (rule.freq === "weekly" && rule.weekdays?.length) {
    const days = sortedDays(rule.weekdays);
    base = rule.interval === 1 && days.join() === "1,2,3,4,5" ? "Weekdays" : `${every} on ${days.map((d) => WEEKDAY[d]).join(", ")}`;
  }
  return rule.basis === "done" ? `${base} after done` : base;
}

/** The choices the Repeat pickers offer (web and mobile). "Count from completion" is a separate toggle (basis). */
export const REPEAT_PRESETS: { key: string; label: string; rule: Recurrence }[] = [
  { key: "daily", label: "Daily", rule: { freq: "daily", interval: 1, basis: "due" } },
  { key: "weekdays", label: "Weekdays", rule: { freq: "weekly", interval: 1, weekdays: [1, 2, 3, 4, 5], basis: "due" } },
  { key: "weekly", label: "Weekly", rule: { freq: "weekly", interval: 1, basis: "due" } },
  { key: "biweekly", label: "Every 2 weeks", rule: { freq: "weekly", interval: 2, basis: "due" } },
  { key: "monthly", label: "Monthly", rule: { freq: "monthly", interval: 1, basis: "due" } },
  { key: "yearly", label: "Yearly", rule: { freq: "yearly", interval: 1, basis: "due" } },
];

const signature = (r: Recurrence) => `${r.freq}|${r.interval}|${sortedDays(r.weekdays ?? []).join()}`;

/** "none", a preset key, or "custom" for a rule no preset matches. */
export function repeatPresetKey(rule: Recurrence | null | undefined): string {
  if (!rule) return "none";
  return REPEAT_PRESETS.find((p) => signature(p.rule) === signature(rule))?.key ?? "custom";
}

/** Rule for a picker choice, keeping the completion toggle. */
export function ruleForPreset(key: string, basis: Recurrence["basis"] = "due"): Recurrence | null {
  const preset = REPEAT_PRESETS.find((p) => p.key === key);
  return preset ? { ...preset.rule, basis } : null;
}
