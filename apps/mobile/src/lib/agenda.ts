// The day-planning rules behind HQ and Tasks. Due dates by their UTC day, "today" by the phone's local day (deadline.ts).
import { moveReminder, type Priority, type Task } from "@mogoj/shared";
import { dayKey, dueDateForDay } from "./deadline";
import { shiftDay } from "./myDay";
import type { TaskPatch, TaskRow } from "./outbox";

const URGENCY: Record<Priority, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const isDone = (r: TaskRow) => r.task.status === "done";
const dueKey = (r: TaskRow) => (r.task.dueDate ? dayKey(r.task.dueDate) : null);
const byUrgency = (a: TaskRow, b: TaskRow) => URGENCY[a.task.priority] - URGENCY[b.task.priority];
/** The order you would work them: soonest due first, then the most urgent. */
export const byDue = (a: TaskRow, b: TaskRow) => (dueKey(a) ?? "9").localeCompare(dueKey(b) ?? "9") || byUrgency(a, b);
const DAYS_SHOWN = 7;

/** What HQ lists for `day`, plus what is late and what comes in the six days after today. */
export function agenda(rows: TaskRow[], day: string, today: string) {
  const open = rows.filter((r) => !isDone(r) && r.task.dueDate);
  const last = shiftDay(today, DAYS_SHOWN - 1);
  return {
    overdue: open.filter((r) => dueKey(r)! < today).sort(byDue),
    day: rows.filter((r) => dueKey(r) === day).sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || byUrgency(a, b)),
    upcoming: open.filter((r) => dueKey(r)! > today && dueKey(r)! <= last).sort(byDue),
  };
}

const utc = (key: string) => new Date(`${key}T12:00:00.000Z`);
const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
const FULL_DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

/** Today and the six days after it, with how many open tasks each has. */
export function weekDays(rows: TaskRow[], today: string) {
  return Array.from({ length: DAYS_SHOWN }, (_, i) => {
    const key = shiftDay(today, i);
    return {
      key,
      day: utc(key).getUTCDate(),
      weekday: WEEKDAY.format(utc(key)),
      open: rows.filter((r) => !isDone(r) && dueKey(r) === key).length,
    };
  });
}

const SHORT_DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
/** "Wednesday, Dec 30": fits a phone's title row. */
export const shortDay = (key: string) => SHORT_DAY.format(utc(key));
export const fullDay = (key: string) => FULL_DAY.format(utc(key));

export function dayTitle(key: string, today: string): string {
  if (key === today) return "Today";
  if (key === shiftDay(today, 1)) return "Tomorrow";
  return fullDay(key);
}

/** Where "not today" sends a task: tomorrow, or a day further if it is already planned for later. */
export function postponeKey(task: Pick<Task, "dueDate">, today: string): string {
  const due = task.dueDate ? dayKey(task.dueDate) : today;
  return shiftDay(due > today ? due : today, 1);
}

/** The edit that puts a task on another day (null: no day). Its reminder keeps its distance from the date. */
export function movePatch(task: Pick<Task, "dueDate" | "remindAt">, key: string | null): TaskPatch {
  const dueDate = key && dueDateForDay(key);
  if (!task.remindAt || !key) return { dueDate };
  const moved = moveReminder(task.dueDate ? dayKey(task.dueDate) : null, key, task.remindAt);
  return moved && new Date(moved).getTime() !== new Date(task.remindAt).getTime() ? { dueDate, remindAt: new Date(moved).toISOString() } : { dueDate };
}

export function summaryLine({ overdue, today, inbox }: { overdue: number; today: number; inbox: number }): string {
  const parts = [overdue && `${overdue} overdue`, today && `${today} due today`, inbox && `${inbox} in inbox`].filter(Boolean);
  return parts.join(" · ") || "Nothing due today";
}

/** The Tasks screen's line, as on the web: "7 open · 2 overdue · 2 critical". */
export function tasksSummary(rows: TaskRow[], today: string): string {
  const open = rows.filter((r) => !isDone(r));
  const overdue = open.filter((r) => r.task.dueDate && dueKey(r)! < today).length;
  const critical = open.filter((r) => r.task.priority === "critical").length;
  return [`${open.length} open`, overdue && `${overdue} overdue`, critical && `${critical} critical`].filter(Boolean).join(" · ");
}

export type GroupBy = "date" | "project" | "priority" | "status";
export interface TaskGroup {
  key: string;
  title: string;
  data: TaskRow[];
}

const STATUS_TITLES: [Task["status"], string][] = [
  ["in_progress", "In progress"],
  ["in_review", "In review"],
  ["todo", "To do"],
];
const PRIORITY_TITLES: [Priority, string][] = [
  ["critical", "Critical"],
  ["high", "High"],
  ["medium", "Medium"],
  ["low", "Low"],
];

/** The Tasks list in sections. Finished tasks are always one last section, whatever the grouping. */
export function groupTasks(rows: TaskRow[], by: GroupBy, today: string): TaskGroup[] {
  const open = rows.filter((r) => !isDone(r)).sort(byDue);
  const pick = (key: string, title: string, test: (r: TaskRow) => boolean): TaskGroup => ({ key, title, data: open.filter(test) });
  const done = { key: "done", title: "Done", data: rows.filter(isDone) };
  let groups: TaskGroup[];
  if (by === "status") {
    groups = STATUS_TITLES.map(([s, title]) => pick(s, title, (r) => r.task.status === s));
  } else if (by === "priority") {
    groups = PRIORITY_TITLES.map(([p, title]) => pick(p, title, (r) => r.task.priority === p));
  } else if (by === "project") {
    const names = new Map(open.flatMap((r) => (r.task.projectId ? [[r.task.projectId, r.task.project?.name ?? "Project"] as const] : [])));
    groups = [
      ...[...names].sort((a, b) => a[1].localeCompare(b[1])).map(([id, name]) => pick(id, name, (r) => r.task.projectId === id)),
      pick("none", "No project", (r) => !r.task.projectId),
    ];
  } else {
    const tomorrow = shiftDay(today, 1);
    const week = shiftDay(today, DAYS_SHOWN - 1);
    const due = (test: (key: string) => boolean) => (r: TaskRow) => dueKey(r) !== null && test(dueKey(r)!);
    groups = [
      pick("overdue", "Overdue", due((k) => k < today)),
      pick("today", "Today", due((k) => k === today)),
      pick("tomorrow", "Tomorrow", due((k) => k === tomorrow)),
      pick("week", "Next 7 days", due((k) => k > tomorrow && k <= week)),
      pick("later", "Later", due((k) => k > week)),
      pick("none", "No date", (r) => !r.task.dueDate),
    ];
  }
  return [...groups, done].filter((g) => g.data.length > 0);
}

export interface TaskFilter {
  /** Tasks sitting in the area directly or through a project (a task's areaId mirrors its project's). */
  areaId?: string;
  priorities?: Priority[];
}

export function matchesFilter(task: Task, { areaId, priorities }: TaskFilter): boolean {
  return (!areaId || task.areaId === areaId) && (!priorities?.length || priorities.includes(task.priority));
}
