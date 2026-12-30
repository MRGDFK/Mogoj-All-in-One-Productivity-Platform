"use client";

import { m } from "motion/react";
import type { InboxItem, InboxType } from "@mogoj/shared";
import { Bell, FileText, FolderKanban, Lightbulb, ListTodo, Trash2, type LucideIcon } from "lucide-react";
import { useAreas } from "@/hooks/useAreas";
import { useDeleteInboxItem } from "@/hooks/useInbox";
import { useProjects } from "@/hooks/useProjects";
import { useUIStore } from "@/store/useUIStore";
import { Button } from "@/components/shared/Button";
import { PRIORITY_LABELS, PriorityIcon } from "@/components/shared/PriorityIcon";
import { dateSummary } from "@/components/tasks/DatePickerPopover";
import { docToText } from "@/lib/tiptap";
import { formatRelativeTime } from "@/lib/utils";

const TYPE_ICONS: Record<InboxType, LucideIcon> = {
  task: ListTodo,
  project: FolderKanban,
  note: FileText,
  idea: Lightbulb,
};
const TYPE_LABELS: Record<InboxType, string> = { task: "Task", project: "Project", note: "Note", idea: "Idea" };

export function InboxItemRow({ item, index = 0 }: { item: InboxItem; index?: number }) {
  const deleteItem = useDeleteInboxItem();
  const openProcessModal = useUIStore((s) => s.openProcessModal);
  const bodyText = docToText(item.body);

  const captured = formatRelativeTime(item.createdAt).replace(/^about /, "");
  const TypeIcon = TYPE_ICONS[item.type];

  return (
    <m.li
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1], delay: Math.min(index, 12) * 0.025 }}
      className="list-row spotlight flex items-start gap-3 rounded-lg px-3 py-1.5"
    >
      <span className="row-edge" aria-hidden />
      <span className="flex h-7.5 shrink-0 items-center text-muted-foreground" title={TYPE_LABELS[item.type]}>
        <TypeIcon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
        <span className="sr-only">{TYPE_LABELS[item.type]}</span>
      </span>
      <div className="row-nudge min-w-0 flex-1">
        {/* Never cut short: what was captured is all there is to sort by */}
        <p className="py-0.75 text-base leading-6 break-words">{item.title}</p>
        {bodyText && <p className="line-clamp-2 pb-0.5 text-sm text-muted-foreground">{bodyText}</p>}
        <CapturedDetails item={item} />
        <p className="pb-0.5 text-xs text-muted-foreground @lg:hidden">{captured}</p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <span className="px-1.5 text-xs leading-7.5 text-muted-foreground @max-lg:hidden">{captured}</span>
        {item.status === "captured" && (
          <span className="flex items-center gap-1">
            <span className="row-actions flex">
              <button
                type="button"
                onClick={() => deleteItem.mutate(item.id)}
                aria-label="Delete"
                className="touch-hit relative flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-white/[0.07] hover:text-danger-text focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </span>
            <Button size="sm" variant="outline" className="h-7.5" onClick={() => openProcessModal(item.id)}>
              Process
            </Button>
          </span>
        )}
      </div>
    </m.li>
  );
}

/** What was typed along with the title: date, priority, project or area. */
function CapturedDetails({ item }: { item: InboxItem }) {
  const { data: areas } = useAreas({ status: "active" });
  const { data: projects } = useProjects({});
  const date = dateSummary(item);
  const place = projects?.find((p) => p.id === item.projectId)?.name ?? areas?.find((a) => a.id === item.areaId)?.name;
  if (!date && !item.priority && !place) return null;
  return (
    <p className="flex flex-wrap pb-1 items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {date && (
        <span className="flex items-center gap-1">
          {item.remindAt && <Bell className="h-3.5 w-3.5 text-brand" aria-hidden />}
          {date}
        </span>
      )}
      {item.priority && (
        <span className="flex items-center gap-1">
          <PriorityIcon priority={item.priority} size={12} /> {PRIORITY_LABELS[item.priority]}
        </span>
      )}
      {place && <span className="truncate">{place}</span>}
    </p>
  );
}
