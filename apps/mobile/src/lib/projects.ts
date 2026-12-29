import type { Project } from "@mogoj/shared";
import type { TaskRow } from "./outbox";

/** GET /projects embeds the area and top-level task counts. */
export type ListedProject = Project & {
  area?: { id: string; name: string; color?: string; icon?: string } | null;
  totalTasks: number;
  completedTasks: number;
};

export interface ProjectSection {
  key: string;
  title: string;
  area: ListedProject["area"];
  data: ListedProject[];
}

/** Done and all tasks per project, counted from what the phone shows, so a tick moves the ring at once. */
export function projectCounts(rows: TaskRow[]): Map<string, { done: number; total: number }> {
  const counts = new Map<string, { done: number; total: number }>();
  for (const { task } of rows) {
    if (!task.projectId) continue;
    const c = counts.get(task.projectId) ?? { done: 0, total: 0 };
    counts.set(task.projectId, { done: c.done + Number(task.status === "done"), total: c.total + 1 });
  }
  return counts;
}

/** Projects grouped by area (alphabetical), server order inside each; archived ones left out. */
export function groupProjects(projects: ListedProject[]): ProjectSection[] {
  const byArea = new Map<string, ProjectSection>();
  for (const p of projects) {
    if (p.status === "archived") continue;
    const title = p.area?.name ?? "No area";
    const section = byArea.get(title) ?? { key: p.area?.id ?? "none", title, area: p.area, data: [] };
    section.data.push(p);
    byArea.set(title, section);
  }
  return [...byArea.values()].sort((a, b) => a.title.localeCompare(b.title));
}
