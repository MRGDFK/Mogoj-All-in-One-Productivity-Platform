"use client";

import { useState } from "react";
import { ViewToggle } from "@/components/shared/ViewToggle";
import { JournalHeatmap } from "@/components/my-day/JournalHeatmap";
import { ProjectActivityCard } from "@/components/dashboard/ThroughputChart";
import { cn } from "@/lib/utils";

type Tab = "streak" | "activity";

const TABS: { value: Tab; label: string }[] = [
  { value: "streak", label: "Streak" },
  { value: "activity", label: "Activity" },
];

/** One panel, two views: the journal streak heatmap or the project activity curve. */
export function ActivityTabs({ className }: { className?: string }) {
  const [tab, setTab] = useState<Tab>("streak");
  const views: Record<Tab, React.ReactNode> = {
    streak: <JournalHeatmap framed={false} className="h-full" />,
    activity: <ProjectActivityCard framed={false} />,
  };
  return (
    <section className={cn("glass flex min-w-0 flex-col rounded-xl p-4", className)}>
      <div className="mb-3.5">
        <ViewToggle value={tab} onChange={setTab} options={TABS} />
      </div>
      {/* Both views share one cell, so the panel keeps its height and nothing below it jumps */}
      <div className="grid flex-1">
        {TABS.map(({ value }) => (
          <div
            key={value}
            inert={value !== tab}
            className={cn(
              "col-start-1 row-start-1 min-w-0 transition-[opacity,visibility] duration-(--dur-base) ease-soft",
              value !== tab && "invisible opacity-0",
            )}
          >
            {views[value]}
          </div>
        ))}
      </div>
    </section>
  );
}
