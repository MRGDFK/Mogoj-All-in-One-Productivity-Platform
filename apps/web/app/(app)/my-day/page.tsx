"use client";

import { useState } from "react";
import { m } from "motion/react";
import { Plus } from "lucide-react";
import { useDashboard } from "@/hooks/useDashboard";
import { PageHeader } from "@/components/shared/PageHeader";
import { Loader } from "@/components/shared/Loader";
import { Section } from "@/components/dashboard/HQDashboard";
import { TodayTasks } from "@/components/dashboard/TodayTasks";
import { ActiveProjects } from "@/components/dashboard/ActiveProjects";
import { NewTaskModal } from "@/components/tasks/NewTaskModal";
import { MyDayHero } from "@/components/my-day/MyDayHero";
import { ActivityTabs } from "@/components/my-day/ActivityTabs";
import { AreaLoadCard } from "@/components/my-day/AreaLoadCard";
import { TodayJournal } from "@/components/my-day/TodayJournal";
import { EASE_SOFT } from "@/lib/motion";
import { formatDate } from "@/lib/utils";

export default function MyDayPage() {
  const { data } = useDashboard();
  const [newTask, setNewTask] = useState<{ projectId?: string; dueDate?: string } | null>(null);
  const openToday = data?.todayTasks.filter((t) => t.status !== "done");

  const blocks = [
    <MyDayHero key="hero" />,
    <div key="today" className="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
      <Section
        title="Today"
        count={openToday?.length}
        action={
          <button
            type="button"
            onClick={() => setNewTask({ dueDate: formatDate(new Date(), "yyyy-MM-dd") })}
            className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground transition-colors duration-(--dur-fast) hover:bg-accent hover:text-foreground"
          >
            <Plus className="h-3 w-3" />
            Add task
          </button>
        }
      >
        {data ? (
          <TodayTasks tasks={data.todayTasks} upcoming={data.upcomingTasks ?? []} inboxCount={data.inboxUnprocessedCount} />
        ) : (
          <Loader label="Loading today…" />
        )}
      </Section>
      <Section title="Active projects" count={data?.activeProjectCount}>
        {data ? (
          <ActiveProjects projects={data.activeProjects} onAddTask={(projectId) => setNewTask({ projectId })} />
        ) : (
          <Loader label="Loading projects…" />
        )}
      </Section>
    </div>,
    // Journal gets the wide column; streak and activity share one tabbed panel beside it.
    // Container queries, not viewport ones: the sidebar eats ~17rem, so `lg` fired with too little room.
    <div key="journal" className="grid grid-cols-1 gap-3 @5xl:grid-cols-3">
      <TodayJournal className="@5xl:col-span-2" />
      <ActivityTabs />
    </div>,
    <AreaLoadCard key="areas" />,
  ];

  return (
    <div>
      <PageHeader title="My Day" />
      <div className="@container space-y-3">
        {blocks.map((block, i) => (
          // Same one-time entrance as HQ: rows fade and rise with a small stagger
          <m.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: EASE_SOFT, delay: 0.05 * i }}
          >
            {block}
          </m.div>
        ))}
      </div>
      {newTask && (
        <NewTaskModal
          key={`${newTask.projectId ?? ""}-${newTask.dueDate ?? ""}`}
          open
          onOpenChange={(open) => !open && setNewTask(null)}
          defaultProjectId={newTask.projectId}
          defaultDueDate={newTask.dueDate}
        />
      )}
    </div>
  );
}
