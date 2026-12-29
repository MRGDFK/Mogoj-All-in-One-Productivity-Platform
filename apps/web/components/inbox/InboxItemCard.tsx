"use client";

import { m } from "motion/react";
import type { InboxItem } from "@mogoj/shared";
import { Bell, Trash2, Check } from "lucide-react";
import { useAreas } from "@/hooks/useAreas";
import { useDeleteInboxItem } from "@/hooks/useInbox";
import { useProjects } from "@/hooks/useProjects";
import { useUIStore } from "@/store/useUIStore";
import { Badge } from "@/components/shared/Badge";
import { Button } from "@/components/shared/Button";
import { PRIORITY_LABELS, PriorityIcon } from "@/components/shared/PriorityIcon";
import { dateSummary } from "@/components/tasks/DatePickerPopover";
import { docToText } from "@/lib/tiptap";
import { formatRelativeTime } from "@/lib/utils";

export function InboxItemCard({ item, index = 0 }: { item: InboxItem; index?: number }) {
  const deleteItem = useDeleteInboxItem();
  const openProcessModal = useUIStore((s) => s.openProcessModal);
  const bodyText = docToText(item.body);

  return (
    <m.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1], delay: Math.min(index, 12) * 0.025 }}
      className="surface-card flex items-start justify-between gap-4 rounded-xl p-4"
    >
      <div className="min-w-0">
        <div className="mb-1 flex items-center gap-2">
          <Badge variant="outline" className="capitalize">
            {item.type}
          </Badge>
          <span className="text-xs text-muted-foreground">{formatRelativeTime(item.createdAt)}</span>
        </div>
        <p className="truncate text-sm font-medium">{item.title}</p>
        {bodyText && <p className="mt-0.5 truncate text-sm text-muted-foreground">{bodyText}</p>}
        <CapturedDetails item={item} />
      </div>

      {item.status === "captured" ? (
        <div className="flex shrink-0 items-center gap-2">
          <Button size="sm" onClick={() => openProcessModal(item.id)}>
            <Check className="h-3.5 w-3.5" />
            Process
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => deleteItem.mutate(item.id)}
            aria-label="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <Badge variant="success" className="shrink-0">
          Processed
        </Badge>
      )}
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
    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {date && (
        <span className="flex items-center gap-1">
          {item.remindAt && <Bell className="h-3 w-3 text-brand" aria-hidden />}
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
