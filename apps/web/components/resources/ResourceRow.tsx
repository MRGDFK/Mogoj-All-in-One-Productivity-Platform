"use client";

import type { Resource } from "@mogoj/shared";
import { ExternalLink, FolderKanban, Trash2 } from "lucide-react";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { useUIStore } from "@/store/useUIStore";
import { tagColorClass } from "@/lib/tagColors";
import { RESOURCE_TYPE_ICONS } from "@/lib/resourceIcons";
import { cn, formatDate } from "@/lib/utils";
import { titleIfCut } from "@/lib/titleIfCut";

const host = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").split(/[/?#]/)[0];

/** The panel around a list of ResourceRow. */
export function ResourceRows({ children, framed = true }: { children: React.ReactNode; framed?: boolean }) {
  return <ul className={cn("row-lines @container", framed ? "glass rounded-xl p-1.5 sm:p-2" : "-mx-3")}>{children}</ul>;
}

/**
 * One resource on a line: name, link, where it belongs, tags and when it last changed.
 * The name's button covers the whole row, so the link and Delete sit above it.
 */
export function ResourceRow({
  resource,
  hidePlaces = false,
  onDelete,
}: {
  resource: Resource;
  /** Inside a project or area the place is already said. */
  hidePlaces?: boolean;
  onDelete?: () => void;
}) {
  const openResourceDetail = useUIStore((s) => s.openResourceDetail);
  const places = hidePlaces
    ? []
    : [...resource.projects.map((p) => ({ ...p, fallback: FolderKanban })), ...resource.areas.map((a) => ({ ...a, fallback: undefined }))];
  const first = places[0];

  return (
    <li className="list-row spotlight group flex min-h-10 items-center gap-3 rounded-lg px-3 py-1 @max-2xl:py-2.5">
      <span className="row-edge" aria-hidden />
      <EntityIcon icon={resource.icon} size={18} fallback={RESOURCE_TYPE_ICONS[resource.type]} className="@max-2xl:self-start @max-2xl:mt-0.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-1 @2xl:flex-row @2xl:items-center @2xl:gap-4">
        <button
          type="button"
          onClick={() => openResourceDetail(resource.id)}
          {...titleIfCut(resource.title)}
          className="min-w-0 rounded-md text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring @2xl:flex-1"
        >
          <span className="row-nudge line-clamp-2 text-base @2xl:line-clamp-1">{resource.title}</span>
        </button>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground @2xl:flex-nowrap @2xl:gap-4">
          {resource.url && (
            <a
              href={resource.url}
              target="_blank"
              rel="noopener noreferrer"
              title={resource.url}
              className="relative z-10 flex min-w-0 max-w-48 items-center gap-1.5 rounded-sm text-brand outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{host(resource.url)}</span>
            </a>
          )}
          {/* An API from before the area page listed tags leaves them out */}
          {(resource.tags ?? []).map((tag) => (
            <span key={tag.id} className={cn("rounded-md px-1.5 py-0.5 text-xs font-medium", tagColorClass(tag.color))}>
              {tag.name}
            </span>
          ))}
          {first && (
            <span className="flex min-w-0 max-w-52 items-center gap-1.5" title={places.map((p) => p.name).join(", ")}>
              <EntityIcon icon={first.icon} color={first.color} size={15} fallback={first.fallback} />
              <span className="truncate">{first.name}</span>
              {places.length > 1 && <span className="shrink-0 tabular-nums">+{places.length - 1}</span>}
            </span>
          )}
          <span className="shrink-0 tabular-nums @2xl:w-14 @2xl:text-right">{formatDate(resource.updatedAt, "MMM d")}</span>
        </div>
      </div>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${resource.title}`}
          className="row-actions touch-hit relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-white/[0.07] hover:text-danger-text focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </li>
  );
}
