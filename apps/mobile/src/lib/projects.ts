import type { Project } from "@mogoj/shared";
import { byDue } from "./agenda";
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

export interface ProjectCount {
  done: number;
  total: number;
  /** The title of the open task to do next. */
  next?: string;
}

/** Done, all and next task per project, read from what the phone shows, so a tick moves the ring at once. */
export function projectCounts(rows: TaskRow[]): Map<string, ProjectCount> {
  const counts = new Map<string, ProjectCount>();
  for (const { task } of [...rows].sort(byDue)) {
    if (!task.projectId) continue;
    const c = counts.get(task.projectId) ?? { done: 0, total: 0 };
    const done = task.status === "done";
    const next = c.next ?? (done ? undefined : task.title);
    counts.set(task.projectId, { done: c.done + Number(done), total: c.total + 1, ...(next && { next }) });
  }
  return counts;
}

/** The Projects screen's line, as on the web: "2 active · 2 of 4 tasks done". */
export function projectsSummary(projects: ListedProject[], counts: Map<string, ProjectCount>): string {
  const active = projects.filter((p) => p.status === "active");
  const sum = (key: "done" | "total") => active.reduce((n, p) => n + (counts.get(p.id)?.[key] ?? 0), 0);
  return [`${active.length} active`, sum("total") > 0 && `${sum("done")} of ${sum("total")} tasks done`].filter(Boolean).join(" · ");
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
