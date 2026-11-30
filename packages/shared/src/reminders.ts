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
