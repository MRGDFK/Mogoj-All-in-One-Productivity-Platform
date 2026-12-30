"use client";

import { useState, useRef, useCallback } from "react";
import { Plus } from "lucide-react";
import type { TaskStatus } from "@mogoj/shared";
import { cn } from "@/lib/utils";

interface QuickAddInputProps {
  status: TaskStatus;
  onAdd: (title: string, status: TaskStatus) => void;
  disabled?: boolean;
  /** Shown instead of "Add task" while disabled, to say why. */
  disabledLabel?: string;
}

export function QuickAddInput({ status, onAdd, disabled, disabledLabel }: QuickAddInputProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = useCallback(() => {
    const trimmed = title.trim();
    if (trimmed) {
      onAdd(trimmed, status);
      setTitle("");
    }
    setIsEditing(false);
  }, [title, status, onAdd]);

  const handleCancel = useCallback(() => {
    setTitle("");
    setIsEditing(false);
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleSubmit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleCancel();
      }
    },
    [handleSubmit, handleCancel],
  );

  if (isEditing) {
    return (
      <div className="mt-1">
        <input
          ref={inputRef}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleCancel}
          placeholder="Task title"
          autoFocus
          className={cn(
            "w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm",
            "placeholder:text-muted-foreground focus:border-ring/60 focus:outline-none focus:ring-2 focus:ring-ring/40",
          )}
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setIsEditing(true);
        setTimeout(() => inputRef.current?.focus(), 0);
      }}
      disabled={disabled}
      className={cn(
        "mt-1 flex min-h-10 w-full items-center gap-2 rounded-xl border border-transparent px-3 py-2 text-left text-sm text-muted-foreground",
        "transition-colors hover:border-dashed hover:border-border hover:bg-white/[0.03] hover:text-foreground",
        "disabled:cursor-not-allowed disabled:opacity-50",
      )}
    >
      <Plus className="h-4 w-4 shrink-0" />
      {disabled && disabledLabel ? disabledLabel : "Add task"}
    </button>
  );
}
