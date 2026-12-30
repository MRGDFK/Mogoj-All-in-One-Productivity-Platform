"use client";

import Link from "next/link";
import { Folder, Layers } from "lucide-react";
import { useAreas } from "@/hooks/useAreas";
import { useTasks } from "@/hooks/useTasks";
import { useProjects } from "@/hooks/useProjects";
import { Section } from "@/components/dashboard/HQDashboard";
import { EmptyState } from "@/components/shared/EmptyState";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { areaLoad, type LoadLevel } from "@/lib/areaLoad";
import { localDayKey } from "@/lib/calendarGrid";
import { cn } from "@/lib/utils";

const BADGE: Record<LoadLevel, { label: string; color: string }> = {
  busy: { label: "Busy", color: "var(--prio-critical)" },
  steady: { label: "Steady", color: "var(--prio-medium)" },
  light: { label: "Light", color: "var(--prio-low)" },
};

const COLS = "grid grid-cols-[minmax(0,1fr)_3rem_4rem_4rem_4.5rem] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_4rem_4.5rem_4.5rem_5rem]";

/** Rule-based workload per active area (see lib/areaLoad.ts). */
export function AreaLoadCard({ className }: { className?: string }) {
  const { data: areas, isLoading } = useAreas({ status: "active" });
  const { data: tasks } = useTasks();
  const { data: projects } = useProjects({});
  const rows = areaLoad(areas ?? [], tasks ?? [], projects ?? [], localDayKey());

  return (
    <Section title="Area load" count={areas ? rows.length : undefined} className={className}>
      {isLoading ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
      ) : rows.length === 0 ? (
        <EmptyState icon={Layers} title="No active areas" description="Areas hold the parts of life you keep up with." />
      ) : (
        <div className="-mx-3">
          <div className={cn(COLS, "border-b border-border px-3 pb-1.5 text-xs text-muted-foreground")}>
            <span>Area</span>
            <span className="text-right">Open</span>
            <span className="text-right">Overdue</span>
            <span className="text-right">Next 7d</span>
            <span />
          </div>
          <ul className="row-lines">
            {rows.map(({ area, open, overdue, dueNext7, level }) => (
              <li
                key={area.id}
                className={cn(COLS, "list-row spotlight min-h-10 rounded-lg px-3 py-1")}
                style={{ "--row-accent": area.color } as React.CSSProperties}
              >
                <span className="row-edge" aria-hidden />
                <Link
                  href={`/areas/${area.id}`}
                  className="min-w-0 rounded-md outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring"
                >
                  <span className="row-nudge flex items-center gap-3">
                    <EntityIcon icon={area.icon} color={area.color} size={17} fallback={Folder} />
                    <span className="truncate text-base">{area.name}</span>
                  </span>
                </Link>
                <span className="text-right text-xs tabular-nums">{open}</span>
                <span className={cn("text-right text-xs tabular-nums", overdue > 0 ? "font-medium text-danger-text" : "text-muted-foreground")}>
                  {overdue}
                </span>
                <span className="text-right text-xs tabular-nums text-muted-foreground">{dueNext7}</span>
                <span className="flex justify-end">
                  <span
                    className="rounded-full px-2 py-0.5 text-xs font-medium"
                    style={{ color: BADGE[level].color, background: `color-mix(in oklab, ${BADGE[level].color} 14%, transparent)` }}
                  >
                    {BADGE[level].label}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}
