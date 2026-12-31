"use client";

import type { Task } from "@mogoj/shared";
import { MoreHorizontal } from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useUIStore } from "@/store/useUIStore";
import { TaskCardContent } from "@/components/tasks/TaskCardContent";

interface TaskCardProps {
  task: Task;
  onClick?: () => void;
  onMenuClick?: () => void;
}

export function TaskCard({ task, onClick, onMenuClick }: TaskCardProps) {
  const openTaskDetail = useUIStore((s) => s.openTaskDetail);
  const handleOpen = () => (onClick ? onClick() : openTaskDetail(task.id));

  return (
    <div data-morph={task.id} className="surface-card spotlight group relative rounded-xl p-3 transition-[border-color] duration-(--dur-fast) hover:border-white/[0.14]">
      <div className="absolute right-1.5 top-1.5">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger aria-label="More actions" className="touch-hit relative rounded-lg p-1.5 text-muted-foreground opacity-0 transition-opacity hover:text-muted-foreground group-hover:opacity-100 [@media(hover:none)]:opacity-100">
            <MoreHorizontal className="h-4.5 w-4.5" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={4} className="glass-overlay z-50 min-w-36 rounded-xl p-1 text-popover-foreground">
              <DropdownMenu.Item
                className="flex cursor-pointer items-center rounded-lg px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-accent"
                onSelect={handleOpen}
              >
                Open
              </DropdownMenu.Item>
              {onMenuClick && (
                <DropdownMenu.Item
                  className="flex cursor-pointer items-center rounded-lg px-2.5 py-2 text-sm text-danger-text outline-none data-[highlighted]:bg-accent"
                  onSelect={onMenuClick}
                >
                  Delete
                </DropdownMenu.Item>
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      <button
        type="button"
        onClick={handleOpen}
        className="w-full text-left"
      >
        <TaskCardContent task={task} />
      </button>
    </div>
  );
}
