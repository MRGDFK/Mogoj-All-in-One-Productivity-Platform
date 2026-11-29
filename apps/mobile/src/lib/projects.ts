import type { Project } from "@mogoj/shared";

/** GET /projects embeds the area and top-level task counts. */
export type ListedProject = Project & {
  area?: { id: string; name: string; color?: string } | null;
  totalTasks: number;
  completedTasks: number;
};

export interface ProjectSection {
  key: string;
  title: string;
  data: (ListedProject & { progress: number })[];
}

/** Projects grouped by area (alphabetical), server order inside each; archived ones left out. */
export function groupProjects(projects: ListedProject[]): ProjectSection[] {
  const byArea = new Map<string, ProjectSection>();
  for (const p of projects) {
    if (p.status === "archived") continue;
    const title = p.area?.name ?? "No area";
    const section = byArea.get(title) ?? { key: p.area?.id ?? "none", title, data: [] };
    section.data.push({ ...p, progress: p.totalTasks ? p.completedTasks / p.totalTasks : 0 });
    byArea.set(title, section);
  }
  return [...byArea.values()].sort((a, b) => a.title.localeCompare(b.title));
}
