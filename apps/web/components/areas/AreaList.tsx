"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Area } from "@mogoj/shared";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { cn } from "@/lib/utils";

// Phones: a wrapping two-line row (name, then counts + progress); the table columns start at sm
const ROW_GRID =
  "flex flex-wrap items-center gap-x-4 gap-y-1.5 sm:grid sm:grid-cols-[minmax(0,2fr)_6rem_6rem_minmax(8rem,1.2fr)_2rem] sm:gap-3";

export function AreaList({ areas }: { areas: Area[] }) {
  return (
    <div className="glass rounded-xl p-1.5 text-sm sm:p-2">
      <div className={cn(ROW_GRID, "px-3 pb-1 pt-1.5 text-xs text-muted-foreground max-sm:hidden")}>
        <span>Area</span>
        <span>Projects</span>
        <span>Open tasks</span>
        <span>Progress</span>
        <span className="sr-only">Open</span>
      </div>
      <div className="row-lines">
        {areas.map((area) => {
          const open = area.openTaskCount ?? 0;
          const done = area.doneTaskCount ?? 0;
          const pct = open + done > 0 ? Math.round((done / (open + done)) * 100) : 0;
          return (
            <Link
              key={area.id}
              data-morph={area.id}
              href={`/areas/${area.id}`}
              className={cn(ROW_GRID, "list-row spotlight group min-h-10 rounded-lg px-3 py-1 max-sm:py-2.5 outline-none focus-visible:ring-1 focus-visible:ring-ring")}
              style={{ "--row-accent": area.color } as React.CSSProperties}
            >
              <span className="row-edge" aria-hidden />
              <div className="row-nudge flex min-w-0 items-center gap-3 max-sm:w-[calc(100%-3rem)]">
                <EntityIcon icon={area.icon} color={area.color} size={17} />
                <span className="truncate text-base">{area.name}</span>
                {area.description && (
                  <span className="hidden truncate text-xs text-muted-foreground lg:inline">{area.description}</span>
                )}
              </div>
              <span className="text-xs tabular-nums max-sm:order-3">
                {area.projectCount ?? 0}
                <span className="text-muted-foreground sm:hidden"> {area.projectCount === 1 ? "project" : "projects"}</span>
              </span>
              <span className="text-xs tabular-nums max-sm:order-3">
                {open}
                <span className="text-muted-foreground sm:hidden"> open</span>
              </span>
              <div className="flex items-center gap-2.5 max-sm:order-3 max-sm:w-32">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: area.color }} />
                </div>
                <span className="w-10 shrink-0 text-xs tabular-nums text-muted-foreground">
                  {open + done > 0 ? `${pct}%` : "—"}
                </span>
              </div>
              <ArrowUpRight className="row-actions h-4 w-4 justify-self-end text-muted-foreground max-sm:order-2 max-sm:ml-auto" aria-hidden />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
