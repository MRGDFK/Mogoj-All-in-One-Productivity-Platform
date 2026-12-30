"use client";

import { useMemo } from "react";
import type { Task } from "@mogoj/shared";
import { ListTodo } from "lucide-react";
import { Loader } from "@/components/shared/Loader";
import { EmptyState } from "@/components/shared/EmptyState";
import { TaskListRow } from "@/components/tasks/TaskListRow";
import { localDayKey } from "@/lib/calendarGrid";
import { groupTasksByDue } from "@/lib/taskGroups";

interface TaskListProps {
  tasks: Task[] | undefined;
  isLoading: boolean;
  onTaskClick?: (task: Task) => void;
  onTaskMenu?: (task: Task) => void;
}

export function TaskList({ tasks, isLoading, onTaskClick, onTaskMenu }: TaskListProps) {
  const today = localDayKey();
  const groups = useMemo(() => groupTasksByDue(tasks ?? [], today), [tasks, today]);

  if (isLoading) return <Loader label="Loading tasks…" />;

  if (groups.length === 0) {
    return <EmptyState icon={ListTodo} title="No tasks found" description="Try adjusting your filters." />;
  }

  return (
    <div className="glass @container space-y-4 rounded-xl p-1.5 pt-3.5 sm:p-2 sm:pt-3.5">
      {groups.map((group) => (
        <section key={group.key} aria-label={group.title}>
          <h2 className="flex items-baseline gap-2 px-3 pb-1 text-base font-semibold tracking-tight">
            {group.title}
            <span className="text-xs font-normal tabular-nums text-muted-foreground">{group.tasks.length}</span>
          </h2>
          <ul className="row-lines">
            {group.tasks.map((task) => (
              <TaskListRow
                key={task.id}
                task={task}
                hideDue={group.key === "today" || group.key === "tomorrow"}
                onClick={onTaskClick ? () => onTaskClick(task) : undefined}
                onMenuClick={onTaskMenu ? () => onTaskMenu(task) : undefined}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
