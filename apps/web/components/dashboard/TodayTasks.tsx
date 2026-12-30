"use client";

import Link from "next/link";
import type { Task } from "@mogoj/shared";
import { Inbox } from "lucide-react";
import { useUIStore } from "@/store/useUIStore";
import { useAreas } from "@/hooks/useAreas";
import { useUpdateTask } from "@/hooks/useTasks";
import { PriorityBadge } from "@/components/shared/Badge";
import { CompletionIcon } from "@/components/shared/CompletionIcon";
import { DeadlineBadge } from "@/components/tasks/DeadlineBadge";
import { cn, isOverdue } from "@/lib/utils";
import { titleIfCut } from "@/lib/titleIfCut";

interface TodayTasksProps {
  tasks: Task[];
  upcoming: Task[];
  inboxCount: number;
}

export function TodayTasks({ tasks, upcoming, inboxCount }: TodayTasksProps) {
  const openTaskDetail = useUIStore((s) => s.openTaskDetail);
  // Fill the panel when today is light, instead of leaving a void
  const showExtras = tasks.filter((t) => t.status !== "done").length < 3;
  const hasExtras = showExtras && (upcoming.length > 0 || inboxCount > 0);

  return (
    <div>
      {tasks.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Nothing due today.</span> You&apos;re all caught up.
        </p>
      ) : (
        <TaskRows>
          {tasks.map((task) => (
            <TaskRow key={task.id} task={task} onOpen={() => openTaskDetail(task.id)} showDeadline={isOverdue(task.dueDate)} showHome />
          ))}
        </TaskRows>
      )}

      {hasExtras && upcoming.length > 0 && (
        <div className="mt-2.5 border-t border-border pt-2.5">
          <h3 className="text-sm font-medium text-muted-foreground">Up next</h3>
          <TaskRows>
            {upcoming.slice(0, 3).map((task) => (
              <TaskRow key={task.id} task={task} onOpen={() => openTaskDetail(task.id)} showDeadline showHome />
            ))}
          </TaskRows>
        </div>
      )}

      {hasExtras && inboxCount > 0 && (
        <Link
          href="/inbox"
          className="spotlight group -mx-3 mt-1 flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm outline-none transition-colors duration-(--dur-fast) hover:bg-white/[0.025] focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Inbox className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
          <span className="min-w-0 flex-1">
            <span className="font-semibold tabular-nums">{inboxCount}</span> {inboxCount === 1 ? "thought" : "thoughts"} to sort in your inbox
          </span>
          <span className="shrink-0 text-sm font-medium text-brand group-hover:underline group-hover:underline-offset-4">
            {inboxCount === 1 ? "Sort it" : "Sort them"}
          </span>
        </Link>
      )}
    </div>
  );
}

/** The rows' hover surface reaches past the text on both sides, so titles line up with the panel heading. */
export function TaskRows({ children }: { children: React.ReactNode }) {
  return <ul className="row-lines -mx-3">{children}</ul>;
}

/**
 * showHome: name where the task lives (project, else area, else "Quick task").
 */
export function TaskRow({
  task,
  onOpen,
  showDeadline,
  showHome = false,
  nested = false,
}: {
  task: Task;
  onOpen: () => void;
  showDeadline: boolean;
  showHome?: boolean;
  /** A subtask, indented under its parent. */
  nested?: boolean;
}) {
  const updateTask = useUpdateTask(task.id);
  // HQ's summary tasks carry the project but not the area, so its name comes from the areas list
  const { data: areas } = useAreas({ status: "active" });
  const areaName = task.area?.name ?? areas?.find((a) => a.id === task.areaId)?.name;
  const done = task.status === "done";
  const late = showDeadline && !done;
  const home = task.project?.name ?? (showHome ? (areaName ?? "Quick task") : undefined);

  return (
    <li
      className={cn("list-row spotlight flex min-h-10 items-center gap-3 rounded-lg px-3 py-1 @max-lg:min-h-12 @max-lg:py-1.5", nested && "pl-11")}
      style={{ "--row-accent": `var(--prio-${task.priority})` } as React.CSSProperties}
    >
      <span className="row-edge" aria-hidden />
      <button
        type="button"
        onClick={() => updateTask.mutate({ status: done ? "todo" : "done" })}
        className="touch-hit relative shrink-0 rounded-full text-muted-foreground outline-none transition-colors duration-(--dur-fast) hover:text-brand focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={done ? "Mark as not done" : "Mark as done"}
      >
        <CompletionIcon done={done} className="h-5 w-5 max-lg:h-6 max-lg:w-6" />
      </button>

      <button
        type="button"
        onClick={onOpen}
        className="row-nudge min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
        {...titleIfCut(task.title)}
      >
        <p className={cn("line-clamp-2 text-base leading-snug @lg:line-clamp-1", done && "text-muted-foreground line-through")}>{task.title}</p>
        {/* Narrow: date and home go under the name, the same shape as an Active projects row */}
        {(home || late) && (
          <p className="flex min-w-0 items-center gap-2.5 text-xs text-muted-foreground @lg:hidden">
            {late && <DeadlineBadge dueDate={task.dueDate} className="shrink-0" />}
            {home && <span className="truncate">{home}</span>}
          </p>
        )}
      </button>

      {home && <span className="max-w-44 shrink-0 truncate text-xs text-muted-foreground @max-lg:hidden">{home}</span>}
      {late && <DeadlineBadge dueDate={task.dueDate} className="shrink-0 @max-lg:hidden" />}
      <span className="flex w-26 shrink-0 @max-lg:w-auto">
        {!done && <PriorityBadge priority={task.priority} status={task.status} />}
      </span>
    </li>
  );
}
