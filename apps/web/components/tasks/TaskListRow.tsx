"use client";

import { memo } from "react";
import { reminderState, type Task } from "@mogoj/shared";
import { CalendarPlus, FolderKanban, MoreHorizontal } from "lucide-react";
import { useUpdateTask } from "@/hooks/useTasks";
import { CompletionIcon } from "@/components/shared/CompletionIcon";
import { cn } from "@/lib/utils";
import { titleIfCut } from "@/lib/titleIfCut";
import { PriorityBadge } from "@/components/tasks/PriorityBadge";
import { DeadlineBadge } from "@/components/tasks/DeadlineBadge";
import { RepeatMark } from "@/components/tasks/RepeatPicker";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { DatePickerPopover } from "@/components/tasks/DatePickerPopover";
import { ReminderBadge } from "@/components/tasks/ReminderBadge";
import { useNow } from "@/hooks/useNow";

interface TaskListRowProps {
  task: Task;
  /** Under a "Today" heading the date is already said. */
  hideDue?: boolean;
  onClick?: () => void;
  onMenuClick?: () => void;
}

function TaskListRowImpl({ task, hideDue = false, onClick, onMenuClick }: TaskListRowProps) {
  const updateTask = useUpdateTask(task.id);
  const rang = reminderState(task, useNow()) === "rang";

  const done = task.status === "done";
  const place = task.project ?? task.area;

  return (
    <li
      data-morph={task.id}
      className={cn(
        "list-row spotlight group flex min-h-10 items-center gap-3 rounded-lg px-3 py-1 @max-3xl:py-2.5",
        rang && "border border-brand/35 bg-brand/[0.06]",
      )}
      style={{ "--row-accent": `var(--prio-${task.priority})` } as React.CSSProperties}
    >
      <span className="row-edge" aria-hidden />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          updateTask.mutate({ status: done ? "todo" : "done" });
        }}
        className="touch-hit relative shrink-0 rounded-full text-muted-foreground outline-none transition-colors duration-(--dur-fast) hover:text-brand focus-visible:ring-2 focus-visible:ring-ring @max-3xl:self-start"
        aria-label="Toggle complete"
      >
        <CompletionIcon done={done} className="h-5 w-5 max-lg:h-6 max-lg:w-6" />
      </button>

      {/* Narrow: the details drop under the name, which gets the full width. Wide: aligned columns. */}
      <div className="flex min-w-0 flex-1 flex-col gap-1 @3xl:flex-row @3xl:items-center @3xl:gap-4">
        <button
          type="button"
          onClick={onClick}
          {...titleIfCut(task.title)}
          className="row-nudge min-w-0 cursor-pointer rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring @3xl:flex-1"
        >
          <p className={cn("line-clamp-2 text-base @3xl:line-clamp-1", done && "text-muted-foreground line-through")}>{task.title}</p>
        </button>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground @3xl:contents">
          <span className="flex min-w-0 items-center gap-1.5 @max-3xl:order-3 @max-3xl:empty:hidden @3xl:w-44 @3xl:shrink-0 @5xl:w-56">
            {place && (
              <>
                <EntityIcon icon={place.icon} color={place.color} size={15} fallback={task.project ? FolderKanban : undefined} />
                <span className="truncate">{place.name}</span>
              </>
            )}
          </span>

          <span className="flex items-center justify-end gap-2.5 @max-3xl:order-2 @max-3xl:empty:hidden @3xl:min-w-28 @3xl:shrink-0">
            <RepeatMark rule={task.recurrence} />
            <ReminderBadge task={task} />
            {!done && !hideDue && <DeadlineBadge dueDate={task.dueDate} />}
          </span>

          <span className={cn("flex @max-3xl:order-1 @3xl:w-26 @3xl:shrink-0", done && "@max-3xl:hidden")}>
            {/* On its own line the plain labels start under the name; only the red pill keeps its padding */}
            <span className={cn(task.priority !== "critical" && "@max-3xl:-ml-2.5")}>
              {!done && <PriorityBadge priority={task.priority} status={task.status} />}
            </span>
          </span>
        </div>
      </div>

      {/* Phones: tapping the task opens its sheet, which has the date and delete */}
      <div className="row-actions flex shrink-0 items-center @max-lg:hidden">
        <DatePickerPopover
          value={{ dueDate: task.dueDate ?? null, remindAt: task.remindAt ?? null, recurrence: task.recurrence ?? null }}
          onChange={(v) =>
            updateTask.mutate({
              dueDate: v.dueDate ? new Date(v.dueDate) : null,
              remindAt: v.remindAt ? new Date(v.remindAt) : null,
              recurrence: v.recurrence,
            })
          }
        >
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            className="touch-hit relative flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-white/[0.07] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Set date"
          >
            <CalendarPlus className="h-4.5 w-4.5" strokeWidth={1.75} />
          </button>
        </DatePickerPopover>
        {onMenuClick && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMenuClick();
            }}
            className="touch-hit relative flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-white/[0.07] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="More actions"
          >
            <MoreHorizontal className="h-4.5 w-4.5" />
          </button>
        )}
      </div>
    </li>
  );
}

export const TaskListRow = memo(TaskListRowImpl);
