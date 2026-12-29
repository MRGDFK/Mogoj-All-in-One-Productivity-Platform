import { z } from "zod";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** `preferences.notifications`. Missing or invalid fields fall back to the defaults. */
export const notificationPrefsSchema = z.object({
  enabled: z.boolean().default(false).catch(false),
  digest: z.boolean().default(true).catch(true),
  digestTime: time.default("08:00").catch("08:00"),
  dueReminders: z.boolean().default(true).catch(true),
  reminderTime: time.default("09:00").catch("09:00"),
});
export type NotificationPrefs = z.infer<typeof notificationPrefsSchema>;

export function readNotificationPrefs(preferences: unknown): NotificationPrefs {
  const raw = preferences && typeof preferences === "object" ? (preferences as Record<string, unknown>).notifications : undefined;
  return notificationPrefsSchema.parse(raw && typeof raw === "object" ? raw : {});
}

/** PATCH /auth/profile replaces preferences wholesale, so merge into the current value. */
export function withNotificationPrefs(
  preferences: Record<string, unknown> | null | undefined,
  prefs: NotificationPrefs,
): Record<string, unknown> & { notifications: NotificationPrefs } {
  return { ...(preferences ?? {}), notifications: prefs };
}

export interface ReminderTask {
  id: string;
  title: string;
  /** ISO string at noon UTC; its UTC date is the due day */
  dueDate: string | null;
  status: string;
  /** Exact reminder time set on the task (ISO); fires even with the Reminders switch off */
  remindAt?: string | null;
}

/**
 * Unprocessed inbox items as reminder tasks. No due date on purpose: only their exact reminder fires,
 * and the digest keeps counting tasks. Once processed, the reminder belongs to the task.
 */
export function inboxReminders(items: { id: string; title: string; status: string; remindAt?: string | null }[]): ReminderTask[] {
  return items
    .filter((i) => i.status === "captured" && i.remindAt)
    .map((i) => ({ id: i.id, title: i.title, status: "todo", dueDate: null, remindAt: i.remindAt }));
}

export interface PlannedReminder {
  /** Stable across re-plans, so a reminder already shown can be recognised */
  id: string;
  kind: "digest" | "due" | "at";
  at: Date;
  title: string;
  body: string;
  taskId?: string;
}

const pad = (n: number) => String(n).padStart(2, "0");
const localKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function localAt(key: string, hhmm: string) {
  const [y, m, d] = key.split("-").map(Number) as [number, number, number];
  const [h, min] = hhmm.split(":").map(Number) as [number, number];
  return new Date(y, m - 1, d, h, min);
}

/**
 * What to notify over the next `days` local days: a morning digest (due today + overdue) and one
 * reminder per open task on its due day, plus every task's own exact reminder (those ignore the
 * switch and the window; a task with one gets no extra due-day reminder). Pure; the caller
 * schedules (mobile) or times (web) them.
 */
export function planReminders(tasks: ReminderTask[], prefs: NotificationPrefs, now: Date, days = 7, cap = 60): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (const t of tasks) {
    if (!t.remindAt || t.status === "done") continue;
    out.push({ id: `at:${t.id}:${t.remindAt}`, kind: "at", at: new Date(t.remindAt), title: t.title, body: "Reminder", taskId: t.id });
  }
  const open = tasks.filter((t) => t.dueDate && t.status !== "done").map((t) => ({ ...t, key: t.dueDate!.slice(0, 10) }));
  if (!prefs.enabled) return finish(out, now, cap);

  for (let i = 0; i < days; i++) {
    const key = localKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
    if (prefs.digest) {
      const due = open.filter((t) => t.key === key).length;
      const overdue = open.filter((t) => t.key < key).length;
      if (due || overdue) {
        const body = [due && `${due} due today`, overdue && `${overdue} overdue`].filter(Boolean).join(" · ");
        out.push({ id: `digest:${key}`, kind: "digest", at: localAt(key, prefs.digestTime), title: "Your day in Mogoj", body });
      }
    }
    if (prefs.dueReminders) {
      for (const t of open.filter((t) => t.key === key && !t.remindAt)) {
        out.push({ id: `due:${t.id}:${key}`, kind: "due", at: localAt(key, prefs.reminderTime), title: t.title, body: "Due today", taskId: t.id });
      }
    }
  }

  return finish(out, now, cap);
}

const finish = (out: PlannedReminder[], now: Date, cap: number) =>
  out.filter((r) => r.at > now).sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, cap);

/** "rang": the reminder time has passed on an open task and nobody dismissed it yet (dismiss clears remindAt). */
export function reminderState(task: { remindAt?: string | null; status: string }, now: Date): "upcoming" | "rang" | null {
  if (!task.remindAt || task.status === "done") return null;
  return new Date(task.remindAt) > now ? "upcoming" : "rang";
}

export type ReminderPreset = "none" | "onDay" | "dayBefore" | "custom";

/** The local reminder time for a preset on due day `dueKey` (yyyy-MM-dd) at `hhmm`. */
export function reminderAt(dueKey: string, preset: "onDay" | "dayBefore", hhmm: string): Date {
  const at = localAt(dueKey, hhmm);
  if (preset === "dayBefore") at.setDate(at.getDate() - 1);
  return at;
}

/** Which preset a stored reminder matches, so the picker can show "On the day (09:00)" instead of a raw time. */
export function reminderPreset(dueKey: string | null, remindAt: string | null, hhmm: string): ReminderPreset {
  if (!remindAt) return "none";
  if (!dueKey) return "custom";
  const t = new Date(remindAt).getTime();
  if (t === reminderAt(dueKey, "onDay", hhmm).getTime()) return "onDay";
  if (t === reminderAt(dueKey, "dayBefore", hhmm).getTime()) return "dayBefore";
  return "custom";
}

/** Moving the due day moves the reminder with it, keeping its local offset (a day early stays a day early). */
export function moveReminder(fromKey: string | null, toKey: string | null, remindAt: string | null): string | null {
  if (!remindAt || !fromKey || !toKey) return remindAt;
  const days = Math.round((Date.parse(`${toKey}T00:00:00Z`) - Date.parse(`${fromKey}T00:00:00Z`)) / 86_400_000);
  const at = new Date(remindAt);
  at.setDate(at.getDate() + days);
  return at.toISOString();
}
