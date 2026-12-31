"use client";

import { FolderKanban, Plus } from "lucide-react";
import type { Project, Task } from "@mogoj/shared";
import { PriorityBadge } from "@/components/shared/Badge";
import { CompletionIcon } from "@/components/shared/CompletionIcon";
import { DeadlineBadge } from "@/components/tasks/DeadlineBadge";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { useUpdateTask } from "@/hooks/useTasks";
import { useUIStore } from "@/store/useUIStore";
import { cn } from "@/lib/utils";
import { titleIfCut } from "@/lib/titleIfCut";

const STATUS = {
  active: { label: "Active", className: "text-muted-foreground" },
  on_hold: { label: "On hold", className: "text-prio-medium" },
  completed: { label: "Completed", className: "text-prio-low" },
  archived: { label: "Archived", className: "text-muted-foreground" },
} as const;

/** One project: how far along it is and what comes next. The name opens it, and so does any empty part of the card. */
export function ProjectCard({ project, next, onAddTask }: { project: Project; next: Task[]; onAddTask: (projectId: string) => void }) {
  const openProjectDetail = useUIStore((s) => s.openProjectDetail);
  const total = project.totalTasks ?? 0;
  const done = project.completedTasks ?? 0;
  const status = STATUS[project.status];

  return (
    <article data-morph={project.id} className="surface-card spotlight relative flex h-full flex-col rounded-xl p-4 transition-[translate,border-color] duration-(--dur-base) ease-soft hover:-translate-y-0.5 hover:border-white/[0.14]">
      <div className="flex items-center gap-3">
        <EntityIcon icon={project.icon} color={project.color} size={17} background fallback={FolderKanban} className="rounded-lg" />
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold leading-snug tracking-tight">
            {/* The button's ::before covers the card, so the whole card opens it without nesting buttons */}
            <button
              type="button"
              {...titleIfCut(project.name)}
              onClick={() => openProjectDetail(project.id)}
              className="block max-w-full rounded-md text-left outline-none before:absolute before:inset-0 before:rounded-xl focus-visible:before:ring-2 focus-visible:before:ring-ring"
            >
              <span className="line-clamp-2">{project.name}</span>
            </button>
          </h3>
          <p className="flex items-center gap-2.5 text-xs">
            <span className={status.className}>{status.label}</span>
            {project.status !== "completed" && <DeadlineBadge dueDate={project.endDate} className="font-normal" />}
          </p>
        </div>
        <span className={cn("flex shrink-0", project.priority !== "critical" && "-mr-2.5")}>
          <PriorityBadge priority={project.priority} status={project.status} />
        </span>
      </div>

      <div className="mt-3.5 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
        <div
          className="h-full origin-left rounded-full bg-brand transition-transform duration-(--dur-slow) ease-soft"
          style={{ transform: `scaleX(${total ? done / total : 0})` }}
        />
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        {total > 0 ? (
          <>
            <span className="font-semibold tabular-nums text-foreground">
              {done} of {total}
            </span>{" "}
            tasks done
          </>
        ) : (
          "No tasks yet"
        )}
      </p>

      {/* Above the card-wide button so these take their own clicks */}
      <div className="relative mt-3 border-t border-border pt-1.5">
        {next.length > 0 ? (
          <ul className="-mx-3">
            {next.map((task) => (
              <NextTask key={task.id} task={task} />
            ))}
          </ul>
        ) : (
          project.status !== "completed" && (
            <button
              type="button"
              onClick={() => onAddTask(project.id)}
              className="-mx-3 flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-brand outline-none transition-colors duration-(--dur-fast) hover:bg-brand/[0.1] focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Plus className="h-4.5 w-4.5" />
              {total > 0 ? "Add the next task" : "Add the first task"}
            </button>
          )
        )}
      </div>
    </article>
  );
}

function NextTask({ task }: { task: Task }) {
  const updateTask = useUpdateTask(task.id);
  const openTaskDetail = useUIStore((s) => s.openTaskDetail);
  const done = task.status === "done";
  return (
    <li
      className="list-row spotlight flex min-h-9 items-center gap-2.5 rounded-lg px-3 max-lg:min-h-11"
      style={{ "--row-accent": `var(--prio-${task.priority})` } as React.CSSProperties}
    >
      <span className="row-edge" aria-hidden />
      <button
        type="button"
        aria-label={done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}
        onClick={() => updateTask.mutate({ status: done ? "todo" : "done" })}
        className="touch-hit relative shrink-0 rounded-full text-muted-foreground outline-none transition-colors duration-(--dur-fast) hover:text-brand focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CompletionIcon done={done} className="h-4.5 w-4.5 max-lg:h-5.5 max-lg:w-5.5" />
      </button>
      <button
        type="button"
        {...titleIfCut(task.title)}
        onClick={() => openTaskDetail(task.id)}
        className={cn(
          "row-nudge min-w-0 flex-1 truncate rounded-md py-1 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
          done && "text-muted-foreground line-through",
        )}
      >
        {task.title}
      </button>
      {!done && <DeadlineBadge dueDate={task.dueDate} />}
    </li>
  );
}
