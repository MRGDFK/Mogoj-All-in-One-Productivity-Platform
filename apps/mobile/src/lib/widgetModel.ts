import type { HQDashboard, Task } from "@mogoj/shared";
import { dayKey } from "./deadline";

export interface WidgetModel {
  state: "empty" | "ready";
  headline: string;
  inbox: number;
  tasks: { id: string; title: string; overdue: boolean; priority: Task["priority"] }[];
}

const MAX_TASKS = 4;

/** What the Today widget shows: open tasks due today or earlier (overdue first) and the inbox count. */
export function widgetModel(data: Pick<HQDashboard, "todayTasks" | "inboxUnprocessedCount"> | null, todayKey: string): WidgetModel {
  if (!data) return { state: "empty", headline: "Open Mogoj to sync", inbox: 0, tasks: [] };
  const open = data.todayTasks
    .filter((t) => t.status !== "done")
    .map((t) => ({ id: t.id, title: t.title, priority: t.priority, overdue: Boolean(t.dueDate && dayKey(t.dueDate) < todayKey) }));
  const dueToday = open.filter((t) => !t.overdue).length;
  // Stable sort: overdue first, otherwise keep the server's order (due date, then priority)
  const tasks = [...open.filter((t) => t.overdue), ...open.filter((t) => !t.overdue)].slice(0, MAX_TASKS);
  return {
    state: "ready",
    headline: dueToday > 0 ? `${dueToday} due today` : open.length > 0 ? `${open.length} overdue` : "All clear today",
    inbox: data.inboxUnprocessedCount,
    tasks,
  };
}
