"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ChevronRight, FolderKanban } from "lucide-react";
import { EntityIcon } from "@/components/shared/EntityIcon";
import type { CreateTaskInput, Priority, Recurrence, TaskStatus } from "@mogoj/shared";
import { createTaskSchema } from "@mogoj/shared";
import { useProjects } from "@/hooks/useProjects";
import { useAreas } from "@/hooks/useAreas";
import { useCreateTask } from "@/hooks/useTasks";
import { getApiErrorMessage } from "@/lib/api";
import { textToDoc } from "@/lib/tiptap";
import { Button } from "@/components/shared/Button";
import { Modal } from "@/components/shared/Modal";
import { Input } from "@/components/shared/Input";
import { Label } from "@/components/shared/Label";
import { Textarea } from "@/components/shared/Textarea";
import { RepeatPicker } from "@/components/tasks/RepeatPicker";
import { ReminderInput } from "@/components/tasks/ReminderInput";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shared/Select";
import { PriorityIcon, PRIORITY_LABELS } from "@/components/shared/PriorityIcon";
import { StatusIcon, STATUS_LABELS } from "@/components/shared/StatusIcon";

const NO_PROJECT = "__none__";
const PRIORITY_OPTIONS: Priority[] = ["low", "medium", "high", "critical"];
const STATUS_OPTIONS: TaskStatus[] = ["todo", "in_progress", "in_review", "done"];

interface NewTaskModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultProjectId?: string;
  /** yyyy-MM-dd */
  defaultDueDate?: string;
}

export function NewTaskModal({ open, onOpenChange, defaultProjectId, defaultDueDate }: NewTaskModalProps) {
  const { data: projects } = useProjects({});
  const { data: areas } = useAreas({ status: "active" });
  const createTask = useCreateTask();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState(defaultProjectId ?? NO_PROJECT);
  const [priority, setPriority] = useState<Priority>("medium");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [dueDate, setDueDate] = useState(defaultDueDate ?? "");
  const [remindAt, setRemindAt] = useState<string | null>(null);
  const [recurrence, setRecurrence] = useState<Recurrence | null>(null);
  const [error, setError] = useState<string | null>(null);

  const contextProject = defaultProjectId ? projects?.find((p) => p.id === defaultProjectId) : undefined;
  const contextArea = contextProject ? areas?.find((a) => a.id === contextProject.areaId) : undefined;

  function reset() {
    setTitle("");
    setDescription("");
    setProjectId(defaultProjectId ?? NO_PROJECT);
    setPriority("medium");
    setStatus("todo");
    setDueDate(defaultDueDate ?? "");
    setRemindAt(null);
    setRecurrence(null);
    setError(null);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = createTaskSchema.safeParse({
      title,
      description: description ? textToDoc(description) : undefined,
      projectId: projectId === NO_PROJECT ? undefined : projectId,
      priority,
      status,
      // Due dates are calendar days at noon UTC; the exact time lives in the reminder.
      dueDate: dueDate ? new Date(`${dueDate}T12:00:00Z`) : undefined,
      remindAt: remindAt ? new Date(remindAt) : undefined,
      isRecurring: Boolean(recurrence),
      recurrence,
      tags: [],
    } satisfies Partial<CreateTaskInput>);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    try {
      await createTask.mutateAsync(parsed.data);
      reset();
      onOpenChange(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      title="Create new task"
      className="max-w-[460px]"
    >
      <form onSubmit={handleCreate} className="space-y-4">
        {defaultProjectId && (
          <div className="flex items-center gap-2 rounded-md border border-blue-500/20 bg-blue-500/10 px-3 py-2 text-xs">
            <EntityIcon icon={contextArea?.icon} color={contextArea?.color} size={14} />
            <span className="text-muted-foreground">{contextArea?.name ?? "No area"}</span>
            <ChevronRight className="h-3 w-3 text-muted-foreground" />
            <EntityIcon icon={contextProject?.icon} color={contextProject?.color} size={14} fallback={FolderKanban} />
            <span className="font-medium text-blue-400">{contextProject?.name ?? "Project"}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="task-title">Task title</Label>
          <Input
            id="task-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Set up deployment pipeline"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-description">Description</Label>
          <Textarea
            id="task-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Provide context or instructions…"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Project</Label>
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger aria-label="Project">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_PROJECT}>No project</SelectItem>
                {projects?.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    <span className="flex items-center gap-1.5">
                      <EntityIcon icon={project.icon} color={project.color} size={14} fallback={FolderKanban} />
                      {project.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Priority</Label>
            <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
              <SelectTrigger aria-label="Priority">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITY_OPTIONS.map((p) => (
                  <SelectItem key={p} value={p}>
                    <span className="flex items-center gap-2">
                      <PriorityIcon priority={p} />
                      {PRIORITY_LABELS[p]}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="task-due-date">Due date</Label>
            <Input id="task-due-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
              <SelectTrigger aria-label="Status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((s) => (
                  <SelectItem key={s} value={s}>
                    <span className="flex items-center gap-1.5">
                      <StatusIcon status={s} size={16} />
                      {STATUS_LABELS[s]}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Repeat</Label>
          <RepeatPicker value={recurrence} onChange={setRecurrence} />
        </div>

        <div className="space-y-1.5">
          <Label>Remind me</Label>
          <ReminderInput
            value={remindAt}
            onChange={setRemindAt}
            className="h-9 rounded-lg border border-input bg-white/[0.03] px-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={createTask.isPending}>
            Create task
          </Button>
        </div>
      </form>
    </Modal>
  );
}
