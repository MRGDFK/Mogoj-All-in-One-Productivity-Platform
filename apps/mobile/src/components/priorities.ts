import type { Priority, Project, Task } from "@mogoj/shared";
import { colors } from "../lib/theme";

export const PRIORITIES: { value: Priority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

export const STATUSES: { value: Task["status"]; label: string }[] = [
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "in_review", label: "In review" },
  { value: "done", label: "Done" },
];

export const PROJECT_STATUSES: { value: Project["status"]; label: string; color: string }[] = [
  { value: "active", label: "Active", color: colors.brand },
  { value: "on_hold", label: "On hold", color: colors.prio.medium },
  { value: "completed", label: "Completed", color: colors.prio.low },
];
