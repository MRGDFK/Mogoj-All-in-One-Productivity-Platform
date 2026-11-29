// Due dates are calendar days stored as noon UTC and read by their UTC day;
// "today" is the device's local day. Same rules as apps/web/lib/calendarGrid.ts
// and apps/web/lib/deadline.ts (copied, not shared, so the web stays untouched).

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const dayNumber = (key: string) => Date.parse(`${key}T00:00:00.000Z`) / 86_400_000;

export function dayKey(date: string | Date): string {
  const d = new Date(date);
  return keyOf(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function localDayKey(date: Date = new Date()): string {
  return keyOf(date.getFullYear(), date.getMonth(), date.getDate());
}

/** The value to send for a task due on `key` (yyyy-MM-dd). */
export function dueDateForDay(key: string): string {
  return `${key}T12:00:00.000Z`;
}

export function deadlineLabel(
  dueDate: string | null | undefined,
  now: Date = new Date(),
): { label: string; tone: "overdue" | "today" | "soon" } | null {
  if (!dueDate) return null;
  const diff = dayNumber(dayKey(dueDate)) - dayNumber(localDayKey(now));
  if (diff < 0) return { label: diff === -1 ? "Yesterday" : `${-diff}d overdue`, tone: "overdue" };
  if (diff === 0) return { label: "Today", tone: "today" };
  return { label: diff === 1 ? "Tomorrow" : `In ${diff}d`, tone: "soon" };
}
