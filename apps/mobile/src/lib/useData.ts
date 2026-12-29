import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Area, Resource, Task } from "@mogoj/shared";
import { useSession } from "./session";
import { withOfflineCache } from "./cache";
import { applyProjectEdits, pendingCreates, taskRows } from "./outbox";
import { useOutbox } from "./outboxContext";
import { projectCounts, type ListedProject } from "./projects";

/** Active areas, in the user's order. */
export function useAreas() {
  const { api, status } = useSession();
  const query = useQuery({
    queryKey: ["areas", "active"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.areas", () => api.request<Area[]>("GET", "/areas?status=active")),
  });
  return { query, areas: query.data ?? NONE };
}

/** Projects with the phone's pending edits; `created` are the ones still waiting for the server. */
export function useProjects() {
  const { api, status } = useSession();
  const { queue } = useOutbox();
  const query = useQuery({
    queryKey: ["projects"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.projects", () => api.request<ListedProject[]>("GET", "/projects")),
  });
  const projects = useMemo(() => applyProjectEdits(query.data ?? [], queue), [query.data, queue]);
  const created = useMemo(() => {
    const known = new Set((query.data ?? []).map((p) => (p as { clientId?: string | null }).clientId).filter((c): c is string => !!c));
    return pendingCreates(queue, "project", known);
  }, [query.data, queue]);
  return { query, projects, created };
}

/**
 * Every task with the phone's pending work on top. The project and area shown come from their own
 * lists, so a move or a rename shows before the server answers.
 */
export function useTasks() {
  const { api, status } = useSession();
  const { queue } = useOutbox();
  const { areas } = useAreas();
  const { projects } = useProjects();
  // Full list on every load: simpler than updatedSince deltas and it also notices deleted tasks.
  const query = useQuery({
    queryKey: ["tasks"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.tasks", () => api.request<Task[]>("GET", "/tasks")),
  });
  const rows = useMemo(() => {
    const projectOf = new Map(projects.map((p) => [p.id, p]));
    const areaOf = new Map(areas.map((a) => [a.id, a]));
    return taskRows(query.data ?? [], queue).map((row) => {
      const project = row.task.projectId ? (projectOf.get(row.task.projectId) ?? row.task.project) : undefined;
      const area = row.task.areaId ? (areaOf.get(row.task.areaId) ?? row.task.area) : undefined;
      return { ...row, task: { ...row.task, project, area } };
    });
  }, [query.data, queue, projects, areas]);
  return { query, rows, counts: useMemo(() => projectCounts(rows), [rows]) };
}

/** Notes, links and files, newest first. */
export function useResources() {
  const { api, status } = useSession();
  const query = useQuery({
    queryKey: ["resources"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.resources", () => api.request<Resource[]>("GET", "/resources")),
  });
  return { query, resources: query.data ?? NO_RESOURCES };
}

const NONE: Area[] = [];
const NO_RESOURCES: Resource[] = [];
