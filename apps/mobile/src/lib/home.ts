import type { HQDashboard } from "@mogoj/shared";
import { dayKey } from "./deadline";

type HomeData = Pick<HQDashboard, "todayTasks" | "inboxUnprocessedCount" | "activeProjectCount" | "weeklyThroughput">;

/** Home tab numbers, same rules as the web HQ header (due dates by UTC day, today by local day). */
export function homeStats(data: HomeData, todayKey: string) {
  const open = data.todayTasks.filter((t) => t.status !== "done");
  const overdue = open.filter((t) => t.dueDate && dayKey(t.dueDate) < todayKey).length;
  const dueToday = open.length - overdue;
  const weeks = data.weeklyThroughput;
  const doneThisWeek = weeks.at(-1)?.completed ?? 0;
  const diff = doneThisWeek - (weeks.at(-2)?.completed ?? 0);
  const parts = [dueToday > 0 && `${dueToday} due today`, overdue > 0 && `${overdue} overdue`, data.inboxUnprocessedCount > 0 && `${data.inboxUnprocessedCount} in inbox`];
  return {
    dueToday,
    overdue,
    inbox: data.inboxUnprocessedCount,
    activeProjects: data.activeProjectCount,
    doneThisWeek,
    weekNote: diff === 0 ? "Same as last week" : `${diff > 0 ? "+" : ""}${diff} vs last week`,
    summary: parts.filter(Boolean).join(" · ") || "Nothing due today",
  };
}
