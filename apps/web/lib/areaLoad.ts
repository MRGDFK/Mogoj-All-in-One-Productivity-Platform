import { dayKey } from "./calendarGrid";
import { shiftDay } from "./journalDay";

export type LoadLevel = "busy" | "steady" | "light";

interface Counts {
  open: number;
  overdue: number;
  dueNext7: number;
}

/** Rule-based load badge (an intelligence layer can replace this later). */
export function loadLevel({ open, overdue, dueNext7 }: Counts): LoadLevel {
  if (overdue >= 2 || dueNext7 >= 5) return "busy";
  if (open === 0 || (dueNext7 === 0 && overdue === 0)) return "light";
  return "steady";
}

interface TaskLike {
  status: string;
  dueDate: string | null;
  areaId: string | null;
  projectId: string | null;
  parentTaskId: string | null;
}
interface ProjectLike {
  id: string;
  areaId: string;
  status: string;
}

export type AreaLoadRow<A> = Counts & { area: A; level: LoadLevel };

const RANK: Record<LoadLevel, number> = { busy: 0, steady: 1, light: 2 };

/**
 * One row per area, busy first. Counts top-level open tasks like GET /areas does: a project task
 * belongs to its project's area (archived projects excluded), other tasks to their own area.
 * `today` is the viewer's local day; due dates are read by UTC day.
 */
export function areaLoad<A extends { id: string }>(
  areas: A[],
  tasks: TaskLike[],
  projects: ProjectLike[],
  today: string,
): AreaLoadRow<A>[] {
  const projectArea = new Map(projects.filter((p) => p.status !== "archived").map((p) => [p.id, p.areaId]));
  const weekOut = shiftDay(today, 7);
  const counts = new Map<string, Counts>(areas.map((a) => [a.id, { open: 0, overdue: 0, dueNext7: 0 }]));

  for (const t of tasks) {
    if (t.status === "done" || t.parentTaskId) continue;
    const areaId = t.projectId ? projectArea.get(t.projectId) : t.areaId;
    const c = areaId ? counts.get(areaId) : undefined;
    if (!c) continue;
    c.open++;
    if (!t.dueDate) continue;
    const due = dayKey(t.dueDate);
    if (due < today) c.overdue++;
    else if (due <= weekOut) c.dueNext7++;
  }

  return areas
    .map((area) => {
      const c = counts.get(area.id)!;
      return { area, ...c, level: loadLevel(c) };
    })
    .sort((a, b) => RANK[a.level] - RANK[b.level]);
}
