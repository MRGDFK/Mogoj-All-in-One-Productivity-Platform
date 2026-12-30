"use client";

import type { Project } from "@mogoj/shared";
import { m } from "motion/react";
import { FolderKanban, Plus } from "lucide-react";
import { EASE_SOFT, STAGGER } from "@/lib/motion";
import { EmptyState } from "@/components/shared/EmptyState";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { DeadlineBadge } from "@/components/tasks/DeadlineBadge";
import { useUIStore } from "@/store/useUIStore";

export function ActiveProjects({ projects, onAddTask }: { projects: Project[]; onAddTask: (projectId: string) => void }) {
  const openProjectDetail = useUIStore((s) => s.openProjectDetail);

  if (projects.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No active projects"
        description="Create a project inside an area to get started."
      />
    );
  }

  return (
    <ul className="row-lines -mx-3 @container">
      {projects.map((project, i) => {
        const total = project.totalTasks ?? 0;
        const done = project.completedTasks ?? 0;
        const pct = total > 0 ? done / total : 0;
        const open = () => openProjectDetail(project.id);
        return (
          <li key={project.id}>
            <div
              role="button"
              tabIndex={0}
              onClick={open}
              onKeyDown={(e) => {
                if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  open();
                }
              }}
              className="list-row spotlight group flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 outline-none focus-visible:ring-1 focus-visible:ring-ring"
              style={project.color ? ({ "--row-accent": project.color } as React.CSSProperties) : undefined}
            >
              <span className="row-edge" aria-hidden />
              <EntityIcon icon={project.icon} color={project.color} size={17} fallback={FolderKanban} />
              <div className="row-nudge min-w-0 flex-1">
                <p className="truncate text-base leading-snug">{project.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {total > 0 ? `${done} of ${total} tasks done` : "No tasks yet"}
                  {project.area && <span className="@max-md:hidden">{`, ${project.area.name}`}</span>}
                </p>
              </div>
              {project.endDate && <DeadlineBadge dueDate={project.endDate} className="@max-sm:hidden" />}
              {total > 0 ? (
                <div className="h-1 w-16 shrink-0 overflow-hidden rounded-full bg-muted @md:w-32">
                  {/* Fills from empty on load */}
                  <m.div
                    className="h-full origin-left rounded-full bg-brand"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: pct }}
                    transition={{ duration: 0.7, ease: EASE_SOFT, delay: 0.15 + Math.min(i, 6) * STAGGER }}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddTask(project.id);
                  }}
                  className="relative flex h-7.5 shrink-0 items-center gap-1 rounded-md px-2 text-sm font-medium text-brand outline-none transition-colors duration-(--dur-fast) hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Plus className="h-4 w-4" />
                  Add task
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
