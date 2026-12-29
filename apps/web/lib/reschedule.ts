import { moveReminder } from "@mogoj/shared";
import { dayKey, dueDateForDay } from "./calendarGrid";

/** The patch for moving a task to another due day (drag, "Schedule today"): its reminder moves along. */
export function movedTo(task: { dueDate: string | null; remindAt: string | null }, key: string): { dueDate: Date; remindAt?: Date } {
  const remindAt = task.dueDate && moveReminder(dayKey(task.dueDate), key, task.remindAt);
  return { dueDate: dueDateForDay(key), ...(remindAt && { remindAt: new Date(remindAt) }) };
}
