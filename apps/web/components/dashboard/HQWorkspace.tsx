"use client";

import { useState } from "react";
import Link from "next/link";
import { m } from "motion/react";
import { ArrowRight, Compass, FileText, Folder, FolderKanban, Layers, ListTodo } from "lucide-react";
import { normalizeSection, type HQDashboard, type TaskQuery } from "@mogoj/shared";
import { useTasks } from "@/hooks/useTasks";
import { useAreas } from "@/hooks/useAreas";
import { useUIStore } from "@/store/useUIStore";
import { ViewToggle } from "@/components/shared/ViewToggle";
import { EmptyState } from "@/components/shared/EmptyState";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { TaskRow, TaskRows } from "@/components/dashboard/TodayTasks";
import { ActiveProjects } from "@/components/dashboard/ActiveProjects";
import { RecentResources } from "@/components/dashboard/RecentResources";
import { openTaskQueue } from "@/lib/openTasks";
import { EASE_SOFT, STAGGER } from "@/lib/motion";
import { cn } from "@/lib/utils";

// The same icons as the sidebar
const TABS = [
  { value: "tasks", label: "Tasks", icon: ListTodo, href: "/tasks", all: "All tasks" },
  { value: "projects", label: "Projects", icon: FolderKanban, href: "/projects", all: "All projects" },
  { value: "resources", label: "Resources", icon: FileText, href: "/resources", all: "All resources" },
  { value: "areas", label: "Areas", icon: Compass, href: "/areas", all: "All areas" },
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
  const select = (next: Tab) =>
    setView((v) => ({ tab: next, dir: index(next) >= index(v.tab) ? 1 : -1 }));

  const { data: tasks, isLoading: tasksLoading } = useTasks(section ? ({ section } as TaskQuery) : undefined);
  const { data: allAreas, isLoading: areasLoading } = useAreas({ status: "active" });
  const areas = section
    ? allAreas?.filter((a) => normalizeSection(a.section)?.toLowerCase() === section.toLowerCase())
    : allAreas;
  const openCount = tasks?.filter((t) => t.status !== "done").length;
  const badges: Partial<Record<Tab, number>> = { tasks: openCount, projects: data.activeProjectCount, areas: areas?.length };
  const active = TABS[index(tab)]!;

  return (
    <section className={cn("glass @container flex flex-col rounded-xl p-4", className)}>
      <div className="mb-2">
        <ViewToggle value={tab} onChange={select} options={TABS.map((t) => ({ ...t, badge: badges[t.value] }))} phoneLabels="active" />
      </div>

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
        className="group mt-2 flex items-center gap-1 self-start rounded-md px-1 py-0.5 text-sm font-medium text-brand outline-none hover:underline hover:underline-offset-4 focus-visible:ring-1 focus-visible:ring-ring"
      >
        {active.all}
        <ArrowRight className="h-4 w-4 transition-transform duration-(--dur-base) ease-soft group-hover:translate-x-0.5" />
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
    <TaskRows>
      {queue.map((task) => (
        <TaskRow key={task.id} task={task} onOpen={() => openTaskDetail(task.id)} showDeadline={Boolean(task.dueDate)} showHome />
      ))}
    </TaskRows>
  );
}

function AreasTab({ areas, loading }: { areas: ReturnType<typeof useAreas>["data"]; loading: boolean }) {
  if (loading) return <Loading />;
  if (!areas?.length) {
    return <EmptyState icon={Layers} title="No areas yet" description="Areas hold the parts of life you keep up with." />;
  }
  return (
    <ul className="row-lines -mx-3">
      {areas.map((area, i) => {
        const open = area.openTaskCount ?? 0;
        const done = area.doneTaskCount ?? 0;
        const projects = area.projectCount ?? 0;
        const pct = open + done > 0 ? done / (open + done) : 0;
        return (
          <li key={area.id}>
            <Link
              href={`/areas/${area.id}`}
              className="list-row spotlight flex items-center min-h-10 gap-3 rounded-lg px-3 py-1.5 outline-none focus-visible:ring-1 focus-visible:ring-ring"
              style={{ "--row-accent": area.color } as React.CSSProperties}
            >
              <span className="row-edge" aria-hidden />
              <EntityIcon icon={area.icon} color={area.color} size={17} fallback={Folder} />
              <span className="row-nudge min-w-0 flex-1">
                <span className="block truncate text-base">{area.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {projects} {projects === 1 ? "project" : "projects"} · {open} open
                </span>
              </span>
              <span className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-muted sm:w-28" aria-hidden>
                <m.span
                  className="block h-full origin-left bg-brand"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: pct }}
                  transition={{ duration: 0.6, ease: EASE_SOFT, delay: Math.min(i, 6) * STAGGER }}
                />
              </span>
              <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                {done}/{open + done}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
