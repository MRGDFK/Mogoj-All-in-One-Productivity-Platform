"use client";

import { useMemo, useState } from "react";
import type { InboxItem, Priority, ProcessInboxItemInput } from "@mogoj/shared";
import { useInboxItems, useProcessInboxItem } from "@/hooks/useInbox";
import { useAreas } from "@/hooks/useAreas";
import { useProjects } from "@/hooks/useProjects";
import { useUIStore } from "@/store/useUIStore";
import { Modal } from "@/components/shared/Modal";
import { Button } from "@/components/shared/Button";
import { Label } from "@/components/shared/Label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/Select";
import { PRIORITY_LABELS, PriorityIcon } from "@/components/shared/PriorityIcon";
import { DatePickerPopover, type DateValue } from "@/components/tasks/DatePickerPopover";
import { getApiErrorMessage } from "@/lib/api";

type Target = ProcessInboxItemInput["target"];

const TARGET_OPTIONS: { value: Target; label: string }[] = [
  { value: "task", label: "Task" },
  { value: "project", label: "Project" },
  { value: "resource", label: "Resource" },
  { value: "discard", label: "Discard" },
];

const NONE = "none"; // Radix Select items can't have an empty value

export function ProcessModal() {
  const processInboxItemId = useUIStore((s) => s.processInboxItemId);
  const closeProcessModal = useUIStore((s) => s.closeProcessModal);

  const { data: items } = useInboxItems({});
  const item = items?.find((i) => i.id === processInboxItemId);
  if (!item) return null;

  return (
    <Modal open onOpenChange={(open) => !open && closeProcessModal()} title="Process inbox item" description={item.title}>
      {/* Keyed: every item starts from its own captured values */}
      <ProcessForm key={item.id} item={item} onClose={closeProcessModal} />
    </Modal>
  );
}

function ProcessForm({ item, onClose }: { item: InboxItem; onClose: () => void }) {
  const { data: areas } = useAreas({ status: "active" });
  const { data: projects } = useProjects({});

  const [target, setTarget] = useState<Target>("task");
  const [areaId, setAreaId] = useState(item.areaId ?? "");
  const [projectId, setProjectId] = useState(item.projectId ?? "");
  const [priority, setPriority] = useState<Priority>(item.priority ?? "medium");
  const [date, setDate] = useState<DateValue>({
    dueDate: item.dueDate ?? null,
    remindAt: item.remindAt ?? null,
    recurrence: item.recurrence ?? null,
  });
  const [error, setError] = useState<string | null>(null);

  const processItem = useProcessInboxItem(item.id);

  const projectsInArea = useMemo(
    () => (areaId ? projects?.filter((p) => p.areaId === areaId) : projects),
    [projects, areaId],
  );

  function pickArea(id: string) {
    setAreaId(id);
    // A project always sits in its own area
    if (projects?.find((p) => p.id === projectId)?.areaId !== id) setProjectId("");
  }

  function pickProject(id: string) {
    setProjectId(id);
    const area = projects?.find((p) => p.id === id)?.areaId;
    if (area) setAreaId(area);
  }

  async function handleSubmit() {
    setError(null);

    let input: ProcessInboxItemInput;
    if (target === "discard") {
      input = { target: "discard" };
    } else if (target === "project") {
      if (!areaId) {
        setError("Choose an area for the new project");
        return;
      }
      input = { target: "project", areaId };
    } else if (target === "resource") {
      // May have neither: a loose note to link later
      input = { target, ...(projectId ? { projectId } : areaId ? { areaId } : {}) };
    } else {
      // Neither project nor area is fine: a quick task. null clears a captured value; what was never
      // captured is left out.
      input = {
        target,
        projectId: projectId || (item.projectId ? null : undefined),
        ...(!projectId && { areaId: areaId || (item.areaId ? null : undefined) }),
        priority,
        dueDate: date.dueDate ? new Date(date.dueDate) : item.dueDate ? null : undefined,
        remindAt: date.remindAt ? new Date(date.remindAt) : item.remindAt ? null : undefined,
        recurrence: date.recurrence ?? (item.recurrence ? null : undefined),
      };
    }

    try {
      await processItem.mutateAsync(input);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Promote to</Label>
        <div className="grid grid-cols-4 gap-1.5">
          {TARGET_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setTarget(opt.value)}
              className={`rounded-md border px-2 py-1.5 text-sm ${
                target === opt.value
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-input text-foreground hover:bg-accent"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {target !== "discard" && (
        <div className="space-y-1.5">
          <Label>Area{target === "project" ? " (required)" : " (optional)"}</Label>
          <Select value={areaId || (item.areaId ? NONE : "")} onValueChange={(id) => pickArea(id === NONE ? "" : id)}>
            <SelectTrigger aria-label="Area">
              <SelectValue placeholder="Choose an area" />
            </SelectTrigger>
            <SelectContent>
              {target !== "project" && <SelectItem value={NONE}>No area</SelectItem>}
              {areas?.map((area) => (
                <SelectItem key={area.id} value={area.id}>
                  {area.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {(target === "task" || target === "resource") && (
        <div className="space-y-1.5">
          <Label>Project (optional)</Label>
          <Select value={projectId || (item.projectId ? NONE : "")} onValueChange={(id) => pickProject(id === NONE ? "" : id)}>
            <SelectTrigger aria-label="Project">
              <SelectValue placeholder="Choose a project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>No project</SelectItem>
              {projectsInArea?.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {target === "task" && (
        <div className="grid gap-4 sm:grid-cols-[2fr_3fr]">
          <div className="space-y-1.5">
            <Label>Priority</Label>
            <Select value={priority} onValueChange={(p) => setPriority(p as Priority)}>
              <SelectTrigger aria-label="Priority">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(PRIORITY_LABELS) as Priority[]).map((p) => (
                  <SelectItem key={p} value={p}>
                    <span className="flex items-center gap-2">
                      <PriorityIcon priority={p} size={14} /> {PRIORITY_LABELS[p]}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Date</Label>
            <DatePickerPopover value={date} onChange={setDate} className="h-9" />
          </div>
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} disabled={processItem.isPending}>
          {target === "discard" ? "Discard" : "Promote"}
        </Button>
      </div>
    </div>
  );
}
