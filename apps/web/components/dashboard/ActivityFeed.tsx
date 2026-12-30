import type { ActivityLogEntry } from "@mogoj/shared";
import { Activity } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { cn, formatRelativeTime } from "@/lib/utils";

const ACTION_VERB: Record<ActivityLogEntry["action"], string> = {
  created: "created",
  updated: "updated",
  deleted: "deleted",
  archived: "archived",
  moved: "moved",
  completed: "completed",
  promoted: "promoted from inbox",
};

export function ActivityFeed({ activity, className }: { activity: ActivityLogEntry[]; className?: string }) {
  if (activity.length === 0) {
    return <EmptyState icon={Activity} title="No activity yet" description="Recent changes will appear here." />;
  }

  return (
    <ul className={cn("grid gap-x-6 gap-y-2", className)}>
      {activity.map((entry) => (
        <li key={entry.id} className="flex items-start gap-3 text-sm">
          <div className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/40" />
          <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
            <p className="min-w-0 truncate text-foreground">
              <span className="font-medium capitalize">{entry.entityType}</span>{" "}
              {ACTION_VERB[entry.action]}
            </p>
            <p className="shrink-0 text-xs text-muted-foreground">{formatRelativeTime(entry.createdAt)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
