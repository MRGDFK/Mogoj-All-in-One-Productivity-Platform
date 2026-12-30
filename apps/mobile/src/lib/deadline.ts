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
  if (diff < 0) return { label: diff === -1 ? "Yesterday" : `${-diff} days late`, tone: "overdue" };
  if (diff === 0) return { label: "Today", tone: "today" };
  return { label: diff === 1 ? "Tomorrow" : `In ${diff} days`, tone: "soon" };
}

/** When a task's own reminder fires, short enough for a row: "2:25 PM", "Tomorrow 9:00 AM", "Fri 9:00 AM", "20 Dec". Past or none → null. */
export function reminderLabel(remindAt: string | null | undefined, now: Date = new Date()): string | null {
  if (!remindAt) return null;
  const at = new Date(remindAt);
  if (at <= now) return null;
  const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  const time = at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (days === 0) return time;
  if (days === 1) return `Tomorrow ${time}`;
  if (days < 7) return `${at.toLocaleDateString(undefined, { weekday: "short" })} ${time}`;
  return at.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** When a reminder that has already fired rang: "Rang 2:25 PM", "Rang yesterday 9:00 AM", "Rang 28 Nov". Not yet or none → null. */
export function rangLabel(remindAt: string | null | undefined, now: Date = new Date()): string | null {
  if (!remindAt) return null;
  const at = new Date(remindAt);
  if (at > now) return null;
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86_400_000);
  const time = at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (days === 0) return `Rang ${time}`;
  if (days === 1) return `Rang yesterday ${time}`;
  return `Rang ${at.toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
}
