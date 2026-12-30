"use client";

import type { Resource } from "@mogoj/shared";
import { FileText, Link2, Image as ImageIcon, File } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { useUIStore } from "@/store/useUIStore";
import { formatRelativeTime } from "@/lib/utils";

const TYPE_ICON = {
  note: FileText,
  pdf: File,
  link: Link2,
  image: ImageIcon,
} as const;

export function RecentResources({ resources }: { resources: Resource[] }) {
  const openResourceDetail = useUIStore((s) => s.openResourceDetail);

  if (resources.length === 0) {
    return <EmptyState icon={FileText} title="No resources yet" description="Notes and files you save will show up here." />;
  }

  return (
    <ul className="-mx-3">
      {resources.map((resource) => {
        const Icon = TYPE_ICON[resource.type];
        const home = resource.projects[0]?.name ?? resource.areas[0]?.name;
        return (
          <li key={resource.id}>
            <button
              type="button"
              onClick={() => openResourceDetail(resource.id)}
              className="list-row spotlight flex w-full items-center gap-4 rounded-xl px-3 py-3 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <Icon className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
              <span className="row-nudge min-w-0 flex-1">
                <span className="block truncate text-base font-medium">{resource.title}</span>
                {home && <span className="block truncate text-xs text-muted-foreground">{home}</span>}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">{formatRelativeTime(resource.createdAt)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
