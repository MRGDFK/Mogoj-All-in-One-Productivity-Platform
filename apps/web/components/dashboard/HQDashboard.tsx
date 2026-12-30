"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { sectionNames, type DashboardQuery } from "@mogoj/shared";
import { useDashboard } from "@/hooks/useDashboard";
import { useAreas } from "@/hooks/useAreas";
import { withSectionParam } from "@/lib/sectionParam";
import { SectionFilter } from "@/components/areas/SectionFilter";
import { HEADER_CONTROL, Kbd, PageHeader } from "@/components/shared/PageHeader";
import { PANEL_ACTION, PanelAction } from "@/components/shared/PanelAction";
import { SummaryLine } from "@/components/shared/SummaryLine";
import { Loader } from "@/components/shared/Loader";
import { TodayTasks } from "@/components/dashboard/TodayTasks";
import { ActiveProjects } from "@/components/dashboard/ActiveProjects";
import { HQWorkspace } from "@/components/dashboard/HQWorkspace";
import { ActivityFeed } from "@/components/dashboard/ActivityFeed";
import { ProjectActivityCard } from "@/components/dashboard/ThroughputChart";
import { HQCalendarWidget } from "@/components/dashboard/HQCalendarWidget";
import { RangReminders } from "@/components/dashboard/RangReminders";
import { NewTaskModal } from "@/components/tasks/NewTaskModal";
import { useQuickCaptureShortcut } from "@/hooks/useQuickCaptureShortcut";
import { useUIStore } from "@/store/useUIStore";
import { formatShortcut, isMacPlatform } from "@/lib/shortcut";
import { cn, formatDate, isOverdue } from "@/lib/utils";

export function Section({
  title,
  count,
  action,
  className,
  children,
}: {
  title: string;
  count?: number;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("glass @container rounded-xl p-4", className)}>
      <div className="mb-1 flex min-h-7.5 items-center gap-2">
        <h2 className="flex items-baseline gap-2 text-base font-semibold tracking-tight">
          {title}
          {count !== undefined && <span className="text-sm font-medium tabular-nums text-muted-foreground">{count}</span>}
        </h2>
        {action && <div className="ml-auto flex items-center gap-2">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/** "3 finished this week, 2 more than last week" */
function weekNote(current: number, previous: number): string {
  const diff = current - previous;
  const compared = diff === 0 ? "same as last week" : `${Math.abs(diff)} ${diff > 0 ? "more" : "fewer"} than last week`;
  return `${current || "Nothing"} finished this week, ${compared}`;
}

/** Phones have the + in the bottom bar for this. */
function QuickCaptureButton() {
  const open = useUIStore((s) => s.setQuickCaptureOpen);
  const { shortcut } = useQuickCaptureShortcut();
  return (
    <button type="button" onClick={() => open(true)} className={cn(HEADER_CONTROL, "max-lg:hidden")}>
      <Plus className="h-4.5 w-4.5" strokeWidth={1.75} />
      Quick capture
      <Kbd keys={formatShortcut(shortcut, isMacPlatform())} />
    </button>
  );
}

/** The date, shortened on phones so it stays on one line. */
function Today() {
  const now = new Date();
  return (
    <>
      <span className="sm:hidden">{formatDate(now, "EEE, MMMM d")}</span>
      <span className="max-sm:hidden">{formatDate(now, "EEEE, MMMM d")}</span>
    </>
  );
}

export function HQDashboard({ section }: { section: string | null }) {
  // ?section= narrows today's tasks and the projects to one section; inbox and activity stay global.
  const { data, isLoading } = useDashboard(section ? ({ section } as DashboardQuery) : undefined);
  const { data: areas } = useAreas({ status: "active" });
  const router = useRouter();
  const sectionFilter = (
    <SectionFilter
      sections={sectionNames(areas ?? [])}
      value={section}
      onChange={(next) => router.replace("/" + withSectionParam(window.location.search, next), { scroll: false })}
    />
  );
  const [newTask, setNewTask] = useState<{ projectId?: string; dueDate?: string } | null>(null);

  if (isLoading || !data) {
    return (
      <div>
        <PageHeader title={<Today />} actions={sectionFilter} />
        <Loader label="Loading your dashboard…" />
      </div>
    );
  }

  // Done tasks stay listed (struck through) after an optimistic tick, but stop counting
  const openToday = data.todayTasks.filter((t) => t.status !== "done");
  const overdue = openToday.filter((t) => isOverdue(t.dueDate)).length;
  const dueToday = openToday.length - overdue;
  const weeks = data.weeklyThroughput;
  const thisWeek = weeks.at(-1)?.completed ?? 0;
  const lastWeek = weeks.at(-2)?.completed ?? 0;
  const addToday = () => setNewTask({ dueDate: formatDate(new Date(), "yyyy-MM-dd") });
  const addToProject = (projectId: string) => setNewTask({ projectId });

  return (
    <div>
      <PageHeader
        title={<Today />}
        description={
          <SummaryLine
            parts={[
              { strong: dueToday || "Nothing", text: "due today", href: "/tasks?dueDate=today" },
              overdue > 0 && { strong: overdue, text: "overdue", tone: "danger", href: "/tasks?dueDate=overdue" },
              data.inboxUnprocessedCount > 0 && { strong: data.inboxUnprocessedCount, text: "waiting in your inbox", href: "/inbox" },
            ]}
          />
        }
        actions={
          <>
            <div className="max-sm:hidden">{sectionFilter}</div>
            <QuickCaptureButton />
          </>
        }
      />
      <div className="mb-3.5 empty:hidden sm:hidden">{sectionFilter}</div>
      <RangReminders className="mb-3.5" />
      {/* Container query, not a viewport one: the sidebar takes 60 or 228px */}
      <div className="@container">
        <div className="grid grid-cols-1 items-start gap-3.5 @4xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="grid min-w-0 gap-3.5">
            <Section title="Today" action={<PanelAction onClick={addToday}>Add task</PanelAction>}>
              <TodayTasks tasks={data.todayTasks} upcoming={data.upcomingTasks ?? []} inboxCount={data.inboxUnprocessedCount} />
            </Section>
            <ProjectActivityCard note={weekNote(thisWeek, lastWeek)} />
            <HQWorkspace data={data} section={section} onAddTask={addToProject} />
          </div>
          <div className="grid min-w-0 gap-3.5">
            <HQCalendarWidget />
            <Section
              title="Active projects"
              action={
                <Link href="/projects" className={PANEL_ACTION}>
                  See all
                </Link>
              }
            >
              <ActiveProjects projects={data.activeProjects} onAddTask={addToProject} />
            </Section>
            <Section title="Recent activity">
              <ActivityFeed activity={data.recentActivity} />
            </Section>
          </div>
        </div>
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
