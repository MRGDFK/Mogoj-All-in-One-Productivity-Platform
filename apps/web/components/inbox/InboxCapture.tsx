"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import type { InboxType } from "@mogoj/shared";
import { useCreateInboxItem } from "@/hooks/useInbox";
import { textToDoc } from "@/lib/tiptap";
import { Button } from "@/components/shared/Button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shared/Select";

const TYPE_OPTIONS: { value: InboxType; label: string }[] = [
  { value: "task", label: "Task" },
  { value: "project", label: "Project" },
  { value: "note", label: "Note" },
  { value: "idea", label: "Idea" },
];

const FIELD = "w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground";

/** One line to type into; a second line for details opens once there is a title. */
export function InboxCapture() {
  const createItem = useCreateInboxItem();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<InboxType>("task");
  const [body, setBody] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    await createItem.mutateAsync({
      title: title.trim(),
      type,
      body: body.trim() ? textToDoc(body.trim()) : undefined,
      attachments: [],
    });

    setTitle("");
    setBody("");
    setType("task");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="glass spotlight flex flex-col gap-2 rounded-xl p-1.5 transition-colors duration-(--dur-fast) focus-within:border-brand/50 sm:flex-row sm:items-start"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 px-3.5">
        <Plus className="mt-2 h-5 w-5 shrink-0 text-muted-foreground max-lg:mt-2.5" strokeWidth={1.75} aria-hidden />
        <div className="min-w-0 flex-1">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Capture a task, idea, or note…"
            aria-label="Capture a task, idea, or note"
            autoFocus
            className={`${FIELD} h-9 text-base max-lg:h-10`}
          />
          {title && (
            <input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Add a detail (optional)"
              aria-label="Detail (optional)"
              className={`${FIELD} mb-1 h-7 text-sm`}
            />
          )}
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Select value={type} onValueChange={(v) => setType(v as InboxType)}>
          <SelectTrigger aria-label="Item type" className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TYPE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="submit" disabled={!title.trim() || createItem.isPending}>
          Capture
        </Button>
      </div>
    </form>
  );
}
