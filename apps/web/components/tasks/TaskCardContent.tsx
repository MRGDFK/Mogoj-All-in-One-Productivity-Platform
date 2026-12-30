import { memo } from "react";
import type { Task } from "@mogoj/shared";
import { CalendarClock, FolderKanban, ListChecks, Paperclip } from "lucide-react";
import { PriorityBadge } from "@/components/shared/Badge";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { getDeadlineDisplay } from "@/lib/deadline";
import { docToText } from "@/lib/tiptap";
import { cn } from "@/lib/utils";
import { RepeatMark } from "@/components/tasks/RepeatPicker";
import { ReminderBadge } from "@/components/tasks/ReminderBadge";

const DEADLINE_COLOR: Record<string, string> = {
  red: "text-danger-text",
  orange: "text-orange-300",
  green: "text-muted-foreground",
  gray: "text-muted-foreground",
};

interface TaskCardContentProps {
  task: Task;
  onTitleClick?: () => void;
  /** Kanban shows priority in the strip above the card, so the pill is redundant there. */
  hidePriority?: boolean;
}

function TaskCardContentImpl({ task, onTitleClick, hidePriority = false }: TaskCardContentProps) {
  const excerpt = docToText(task.description).trim();
  const subtasks = task.subtasks ?? [];
  const subtasksDone = subtasks.filter((s) => s.status === "done").length;
  const resourceCount = task._count?.resources ?? 0;
  const done = task.status === "done";
  // Finished work can't be late
  const deadline = done ? null : getDeadlineDisplay(task.dueDate);

  return (
    <div className="flex flex-col gap-2">
      <p
        onClick={
          onTitleClick
            ? (e) => {
                e.stopPropagation();
                onTitleClick();
              }
            : undefined
        }
        className={cn(
          "line-clamp-3 pr-7 text-sm font-medium leading-snug text-foreground",
          onTitleClick && "cursor-pointer hover:underline",
          done && "text-muted-foreground line-through",
        )}
      >
        {task.title}
      </p>

      {excerpt && <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{excerpt}</p>}

      {(task.project?.name || task.area?.name) && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {task.project?.name && (
            <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium">
              <EntityIcon icon={task.project.icon} color={task.project.color} size={14} fallback={FolderKanban} />
              <span className="truncate">{task.project.name}</span>
            </span>
          )}
          {task.area?.name && (
            <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md bg-muted px-1.5 py-0.5 text-xs">
              <EntityIcon icon={task.area.icon} color={task.area.color} size={14} />
              <span className="truncate">{task.area.name}</span>
            </span>
          )}
        </div>
      )}

      {!hidePriority && (
        // Plain labels line up with the title; only the red pill keeps its padding
        <span className={cn("flex", task.priority !== "critical" && "-ml-2.5")}>
          <PriorityBadge priority={task.priority} status={task.status} />
        </span>
      )}

      <ReminderBadge task={task} className="self-start" />

      {(subtasks.length > 0 || resourceCount > 0 || deadline || task.recurrence) && (
        <div className="flex items-center gap-3 border-t border-border pt-2 text-xs font-medium tabular-nums text-muted-foreground">
          {subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1" title="Subtasks done">
              <ListChecks className="h-3.5 w-3.5" />
              {subtasksDone}/{subtasks.length}
            </span>
          )}
          {resourceCount > 0 && (
            <span className="inline-flex items-center gap-1" title="Linked resources">
              <Paperclip className="h-3.5 w-3.5" />
              {resourceCount}
            </span>
          )}
          <RepeatMark rule={task.recurrence} className="ml-auto" />
          {deadline && (
            <span className={cn("inline-flex items-center gap-1", !task.recurrence && "ml-auto", DEADLINE_COLOR[deadline.color])}>
              <CalendarClock className="h-3.5 w-3.5" />
              {deadline.label}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export const TaskCardContent = memo(TaskCardContentImpl);
