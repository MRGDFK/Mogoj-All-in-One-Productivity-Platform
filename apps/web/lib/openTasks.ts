import type { Task } from "@mogoj/shared";

const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 } as const;

type QueueTask = Pick<Task, "id" | "status" | "priority" | "dueDate" | "createdAt">;

/**
 * HQ "Tasks" tab: open tasks in the order you'd work them. Dated tasks first by due day
 * (due dates are noon UTC, so the date part is the day), then undated; ties go to
 * higher priority, then the newest. Quick tasks (no area/project) are included.
 */
export function openTaskQueue<T extends QueueTask>(tasks: T[], limit: number): T[] {
  const day = (t: T) => t.dueDate?.slice(0, 10) ?? "~"; // "~" sorts after any date by code point
  const cmp = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
  return tasks
    .filter((t) => t.status !== "done")
    .sort(
      (a, b) =>
        cmp(day(a), day(b)) ||
        PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
        b.createdAt.localeCompare(a.createdAt),
    )
    .slice(0, limit);
}
