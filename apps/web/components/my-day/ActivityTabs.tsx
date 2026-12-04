"use client";

import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/shared/Tabs";
import { JournalHeatmap } from "@/components/my-day/JournalHeatmap";
import { ProjectActivityCard } from "@/components/dashboard/ThroughputChart";
import { cn } from "@/lib/utils";

type Tab = "streak" | "activity";

/** One panel, two views: the journal streak heatmap or the project activity curve. */
export function ActivityTabs({ className }: { className?: string }) {
  const [tab, setTab] = useState<Tab>("streak");
  return (
    <section className={cn("glass flex flex-col rounded-2xl p-4", className)}>
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList className="-mx-1 mb-3">
          <TabsTrigger value="streak" className="px-2.5 sm:px-3">Streak</TabsTrigger>
          <TabsTrigger value="activity" className="px-2.5 sm:px-3">Activity</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "streak" ? <JournalHeatmap framed={false} className="flex-1" /> : <ProjectActivityCard framed={false} />}
    </section>
  );
}
