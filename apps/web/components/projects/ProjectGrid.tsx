"use client";

import { useMemo } from "react";
import type { Project, Task } from "@mogoj/shared";
import { m } from "motion/react";
import { staggerIn } from "@/lib/motion";
import { FolderKanban } from "lucide-react";
import { Loader } from "@/components/shared/Loader";
import { EmptyState } from "@/components/shared/EmptyState";
import { useTasks } from "@/hooks/useTasks";
import { openTaskQueue } from "@/lib/openTasks";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { EntityIcon } from "@/components/shared/EntityIcon";

interface AreaGroup {
  areaId: string;
  area: Project["area"];
  projects: Project[];
}

const NEXT_SHOWN = 2;

export function ProjectGrid({
  projects,
  isLoading,
  onAddTask,
}: {
  projects: Project[] | undefined;
  isLoading: boolean;
  onAddTask: (projectId: string) => void;
}) {
  const { data: tasks } = useTasks();
  // Each project's next open tasks, in the order you'd work them
  const nextByProject = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of openTaskQueue(tasks ?? [], Infinity)) {
      if (!task.projectId) continue;
      const list = map.get(task.projectId) ?? [];
      if (list.length < NEXT_SHOWN) map.set(task.projectId, [...list, task]);
    }
    return map;
  }, [tasks]);

  if (isLoading) return <Loader label="Loading projects…" />;

  if (!projects || projects.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No projects found"
        description="Create a project from inside an area to get started."
      />
    );
  }

  const groups = new Map<string, AreaGroup>();
  for (const project of projects) {
    const areaId = project.area?.id ?? "__none__";
    if (!groups.has(areaId)) {
      groups.set(areaId, { areaId, area: project.area, projects: [] });
    }
    groups.get(areaId)!.projects.push(project);
  }

  return (
    <div className="flex flex-col gap-5">
      {[...groups.values()].map((group) => (
        <div key={group.areaId} className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <EntityIcon icon={group.area?.icon} color={group.area?.color} size={17} />
            {group.area?.name ?? "No area"}
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-3">
            {group.projects.map((project, i) => (
              <m.div key={project.id} {...staggerIn(i)} className="min-w-0">
                <ProjectCard project={project} next={nextByProject.get(project.id) ?? []} onAddTask={onAddTask} />
              </m.div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
