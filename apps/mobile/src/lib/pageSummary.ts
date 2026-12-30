import type { Area, JournalListItem, Resource, ResourceType } from "@mogoj/shared";

// The line under each page's title, in the web's words (its SummaryLine). "" when there is nothing to count.

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "3 areas, 5 projects, 12 of 30 tasks done" */
export function areasSummary(areas: Pick<Area, "projectCount" | "openTaskCount" | "doneTaskCount">[]): string {
  if (!areas.length) return "";
  const sum = (key: "projectCount" | "openTaskCount" | "doneTaskCount") => areas.reduce((n, a) => n + (a[key] ?? 0), 0);
  const done = sum("doneTaskCount");
  const total = done + sum("openTaskCount");
  const parts = [count(areas.length, "area"), count(sum("projectCount"), "project")];
  if (total) parts.push(`${done} of ${total} ${total === 1 ? "task" : "tasks"} done`);
  return parts.join(", ");
}

const TYPES: [ResourceType, string][] = [
  ["note", "note"],
  ["link", "link"],
  ["pdf", "PDF"],
  ["image", "image"],
];

/** "3 notes, 1 link" */
export function resourcesSummary(resources: Pick<Resource, "type">[]): string {
  return TYPES.map(([type, one]) => [resources.filter((r) => r.type === type).length, one] as const)
    .filter(([n]) => n > 0)
    .map(([n, one]) => count(n, one))
    .join(", ");
}

/** "12 days written, 3,400 words" */
export function logbookSummary(entries: Pick<JournalListItem, "wordCount">[]): string {
  if (!entries.length) return "";
  const words = entries.reduce((n, e) => n + e.wordCount, 0);
  const shown = String(words).replace(/\B(?=(\d{3})+$)/g, ",");
  return `${count(entries.length, "day")} written, ${shown} ${words === 1 ? "word" : "words"}`;
}
