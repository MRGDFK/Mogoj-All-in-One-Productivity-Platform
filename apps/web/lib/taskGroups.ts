import type { Task } from "@mogoj/shared";
import { dayKey } from "./calendarGrid";

type Dated = Pick<Task, "status" | "priority" | "dueDate">;

export interface TaskGroup<T> {
  key: "overdue" | "today" | "tomorrow" | "week" | "later" | "none" | "done";
  title: string;
  tasks: T[];
}

const shift = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00.000Z`) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * The Tasks list in sections by due day, the same ones the phone uses. Finished tasks come last,
 * whatever their date. Keeps the given order inside a section and leaves out empty ones.
 */
export function groupTasksByDue<T extends Dated>(tasks: T[], today: string): TaskGroup<T>[] {
  const tomorrow = shift(today, 1);
  const week = shift(today, 6);
  const groups: TaskGroup<T>[] = [
    { key: "overdue", title: "Overdue", tasks: [] },
    { key: "today", title: "Today", tasks: [] },
    { key: "tomorrow", title: "Tomorrow", tasks: [] },
    { key: "week", title: "Next 7 days", tasks: [] },
    { key: "later", title: "Later", tasks: [] },
    { key: "none", title: "No date", tasks: [] },
    { key: "done", title: "Done", tasks: [] },
  ];
  const keyFor = (task: T): TaskGroup<T>["key"] => {
    if (task.status === "done") return "done";
    if (!task.dueDate) return "none";
    const due = dayKey(task.dueDate);
    if (due < today) return "overdue";
    if (due === today) return "today";
    if (due === tomorrow) return "tomorrow";
    return due <= week ? "week" : "later";
  };
  for (const task of tasks) groups.find((g) => g.key === keyFor(task))!.tasks.push(task);
  return groups.filter((g) => g.tasks.length > 0);
}

/** The numbers in the Tasks page's summary. Finished tasks count for nothing but `total`. */
export function taskCounts(tasks: Dated[], today: string) {
  const open = tasks.filter((t) => t.status !== "done");
  return {
    total: tasks.length,
    open: open.length,
    overdue: open.filter((t) => t.dueDate && dayKey(t.dueDate) < today).length,
    today: open.filter((t) => t.dueDate && dayKey(t.dueDate) === today).length,
    critical: open.filter((t) => t.priority === "critical").length,
  };
}
