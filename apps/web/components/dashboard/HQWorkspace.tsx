"use client";

import { useState } from "react";
import Link from "next/link";
import { m } from "motion/react";
import { ArrowRight, Folder, Layers, ListTodo } from "lucide-react";
import { normalizeSection, type HQDashboard, type TaskQuery } from "@mogoj/shared";
import { useTasks } from "@/hooks/useTasks";
import { useAreas } from "@/hooks/useAreas";
import { useUIStore } from "@/store/useUIStore";
import { Tabs, TabsList, TabsTrigger } from "@/components/shared/Tabs";
import { EmptyState } from "@/components/shared/EmptyState";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { TaskRow } from "@/components/dashboard/TodayTasks";
import { ActiveProjects } from "@/components/dashboard/ActiveProjects";
import { RecentResources } from "@/components/dashboard/RecentResources";
import { openTaskQueue } from "@/lib/openTasks";
import { EASE_SOFT, STAGGER } from "@/lib/motion";
import { cn } from "@/lib/utils";

const TABS = [
  { value: "tasks", label: "Tasks", href: "/tasks", all: "All tasks" },
  { value: "projects", label: "Projects", href: "/projects", all: "All projects" },
  { value: "resources", label: "Resources", href: "/resources", all: "All resources" },
  { value: "areas", label: "Areas", href: "/areas", all: "All areas" },
] as const;
type Tab = (typeof TABS)[number]["value"];

const TASK_LIMIT = 8;

/** HQ's PARA panel: one tabbed surface for open tasks, active projects, recent resources and areas. */
export function HQWorkspace({
  data,
  onAddTask,
  section = null,
  className,
}: {
  data: HQDashboard;
  onAddTask: (projectId: string) => void;
  /** HQ's ?section= filter: scopes the tasks and areas tabs like the rest of HQ. */
  section?: string | null;
  className?: string;
}) {
  // dir: which way the new panel slides in (towards the tab you moved to)
  const [{ tab, dir }, setView] = useState<{ tab: Tab; dir: 1 | -1 }>({ tab: "tasks", dir: 1 });
  const index = (t: Tab) => TABS.findIndex((x) => x.value === t);
  const select = (next: string) =>
    setView((v) => ({ tab: next as Tab, dir: index(next as Tab) >= index(v.tab) ? 1 : -1 }));

  const { data: tasks, isLoading: tasksLoading } = useTasks(section ? ({ section } as TaskQuery) : undefined);
  const { data: allAreas, isLoading: areasLoading } = useAreas({ status: "active" });
  const areas = section
    ? allAreas?.filter((a) => normalizeSection(a.section)?.toLowerCase() === section.toLowerCase())
    : allAreas;
  const openCount = tasks?.filter((t) => t.status !== "done").length;
  const active = TABS[index(tab)]!;

  return (
    <section className={cn("glass flex flex-col rounded-2xl p-4", className)}>
      <Tabs value={tab} onValueChange={select}>
        <TabsList className="-mx-1 mb-2">
          <TabsTrigger value="tasks" badge={openCount} className="px-2.5 sm:px-3">Tasks</TabsTrigger>
          <TabsTrigger value="projects" badge={data.activeProjectCount} className="px-2.5 sm:px-3">Projects</TabsTrigger>
          <TabsTrigger value="resources" className="px-2.5 sm:px-3">Resources</TabsTrigger>
          <TabsTrigger value="areas" badge={areas?.length} className="px-2.5 sm:px-3">Areas</TabsTrigger>
        </TabsList>
      </Tabs>

      <m.div
        key={tab}
        className="flex-1"
        initial={{ opacity: 0, x: 10 * dir }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22, ease: EASE_SOFT }}
      >
        {tab === "tasks" && <TasksTab tasks={tasks} loading={tasksLoading} />}
        {tab === "projects" && <ActiveProjects projects={data.activeProjects} onAddTask={onAddTask} />}
        {tab === "resources" && <RecentResources resources={data.recentResources} />}
        {tab === "areas" && <AreasTab areas={areas} loading={areasLoading} />}
      </m.div>

      <Link
        href={active.href}
        className="group mt-3 flex items-center gap-1 self-start rounded-md px-1 py-0.5 text-xs text-muted-foreground outline-none transition-colors duration-(--dur-fast) hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
      >
        {active.all}
        <ArrowRight className="h-3 w-3 transition-transform duration-(--dur-base) ease-soft group-hover:translate-x-0.5" />
      </Link>
    </section>
  );
}

function Loading() {
  return <p className="px-1 py-6 text-center text-sm text-muted-foreground">Loading…</p>;
}

function TasksTab({ tasks, loading }: { tasks: ReturnType<typeof useTasks>["data"]; loading: boolean }) {
  const openTaskDetail = useUIStore((s) => s.openTaskDetail);
  if (loading) return <Loading />;
  const queue = openTaskQueue(tasks ?? [], TASK_LIMIT);
  if (queue.length === 0) {
    return <EmptyState icon={ListTodo} title="No open tasks" description="Capture something, or enjoy the quiet." />;
  }
  return (
    <ul className="-mx-2">
      {queue.map((task) => (
        <TaskRow key={task.id} task={task} onOpen={() => openTaskDetail(task.id)} showDeadline={Boolean(task.dueDate)} showHome />
      ))}
    </ul>
  );
}

function AreasTab({ areas, loading }: { areas: ReturnType<typeof useAreas>["data"]; loading: boolean }) {
  if (loading) return <Loading />;
  if (!areas?.length) {
    return <EmptyState icon={Layers} title="No areas yet" description="Areas hold the parts of life you keep up with." />;
  }
  return (
    <ul className="-mx-2">
      {areas.map((area, i) => {
        const open = area.openTaskCount ?? 0;
        const done = area.doneTaskCount ?? 0;
        const projects = area.projectCount ?? 0;
        const pct = open + done > 0 ? done / (open + done) : 0;
        return (
          <li key={area.id}>
            <Link
              href={`/areas/${area.id}`}
              className="list-row spotlight flex items-center gap-3 rounded-lg px-2 py-2 outline-none focus-visible:ring-1 focus-visible:ring-ring"
              style={{ "--row-accent": area.color } as React.CSSProperties}
            >
              <span className="row-edge" aria-hidden />
              <EntityIcon icon={area.icon} color={area.color} size={16} fallback={Folder} />
              <span className="row-nudge min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{area.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {projects} {projects === 1 ? "project" : "projects"} · {open} open
                </span>
              </span>
              <span className="h-1 w-20 shrink-0 overflow-hidden rounded-full bg-muted sm:w-28" aria-hidden>
                <m.span
                  className="block h-full origin-left bg-brand"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: pct }}
                  transition={{ duration: 0.6, ease: EASE_SOFT, delay: Math.min(i, 6) * STAGGER }}
                />
              </span>
              <span className="w-12 shrink-0 text-right font-mono text-xs tabular-nums text-muted-foreground">
                {done}/{open + done}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
