"use client";

import { ArrowUpRight, FolderKanban, MoreHorizontal } from "lucide-react";
import type { Project } from "@mogoj/shared";
import { Badge, PriorityBadge } from "@/components/shared/Badge";
import { DeadlineBadge } from "@/components/tasks/DeadlineBadge";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/shared/DropdownMenu";
import { useUIStore } from "@/store/useUIStore";
import { cn } from "@/lib/utils";

// Shared by the header and every row so the columns always line up
// Phones: a wrapping two-line row (name + actions, then meta); the table columns start at sm
export const PROJECT_ROW_GRID =
  "flex flex-wrap items-center gap-x-3 gap-y-2 sm:grid sm:grid-cols-[minmax(0,2.4fr)_6.5rem_6.5rem_minmax(7rem,1.2fr)_6.5rem_4rem] sm:gap-4";

const STATUS_VARIANT = {
  active: "primary",
  on_hold: "warning",
  completed: "success",
  archived: "default",
} as const;

export function ProjectRow({ project, onDelete }: { project: Project; onDelete: (project: Project) => void }) {
  const openProjectDetail = useUIStore((s) => s.openProjectDetail);
  const totalTasks = project.totalTasks ?? 0;
  const completedTasks = project.completedTasks ?? 0;
  const progressPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const open = () => openProjectDetail(project.id);

  return (
    <div
      data-morph={project.id}
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          open();
        }
      }}
      className={cn(
        PROJECT_ROW_GRID,
        "list-row spotlight group min-h-11 cursor-pointer rounded-lg px-3 py-1 max-sm:py-2.5 outline-none focus-visible:ring-1 focus-visible:ring-ring",
      )}
      style={{ "--row-accent": `var(--prio-${project.priority})` } as React.CSSProperties}
    >
      <span className="row-edge" aria-hidden />

      <div className="row-nudge flex min-w-0 items-center gap-3 max-sm:order-1 max-sm:w-[calc(100%-5.5rem)]">
        <EntityIcon icon={project.icon} color={project.color} size={17} fallback={FolderKanban} />
        <span className="min-w-0">
          <span className="block truncate text-base leading-snug">{project.name}</span>
          {project.area?.name && <span className="block truncate text-xs text-muted-foreground">{project.area.name}</span>}
        </span>
      </div>

      <div className="max-sm:order-3">
        <Badge variant={STATUS_VARIANT[project.status]} className="capitalize">
          {project.status.replace("_", " ")}
        </Badge>
      </div>

      <div className="max-sm:order-3">
        <PriorityBadge priority={project.priority} status={project.status} />
      </div>

      <div className="flex items-center gap-2.5 max-sm:order-3 max-sm:w-32">
        {totalTasks > 0 ? (
          <>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-brand transition-shadow duration-(--dur-base) group-hover:shadow-[0_0_8px_rgb(124_156_255/0.6)]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="w-13 shrink-0 text-xs tabular-nums text-muted-foreground">
              <span className="group-hover:hidden">{progressPct}%</span>
              <span className="hidden group-hover:inline">
                {completedTasks} of {totalTasks}
              </span>
            </span>
          </>
        ) : (
          <span className="text-xs text-muted-foreground">No tasks</span>
        )}
      </div>

      <div className={cn("max-sm:order-3", !project.endDate && "max-sm:hidden")}>
        {!project.endDate ? (
          <span className="text-xs text-muted-foreground">No date</span>
        ) : (
          project.status !== "completed" && <DeadlineBadge dueDate={project.endDate} />
        )}
      </div>

      <div className="row-actions flex items-center justify-end gap-0.5 max-sm:order-2 max-sm:ml-auto">
        <ArrowUpRight className="h-4 w-4 text-muted-foreground" aria-hidden />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              onClick={(e) => e.stopPropagation()}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="More actions"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onClick={open}>Open</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onDelete(project)} className="text-danger-text focus:text-danger-text">
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
