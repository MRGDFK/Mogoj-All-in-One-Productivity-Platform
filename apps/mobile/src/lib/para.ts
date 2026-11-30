import type { Project, SearchResults, Task, TipTapDocument } from "@mogoj/shared";

/** Area screen: its non-archived projects, and its open tasks that sit directly in the area. */
export function areaContents<P extends Pick<Project, "areaId" | "status">, T extends Pick<Task, "areaId" | "projectId" | "status">>(
  areaId: string,
  projects: P[],
  tasks: T[],
) {
  return {
    projects: projects.filter((p) => p.areaId === areaId && p.status !== "archived"),
    tasks: tasks.filter((t) => t.areaId === areaId && !t.projectId && t.status !== "done"),
  };
}

type Node = { type?: string; text?: string; content?: Node[] };
const textOf = (n: Node): string => (n.type === "text" ? (n.text ?? "") : (n.content ?? []).map(textOf).join(""));
const BLOCKS = new Set(["paragraph", "heading", "codeBlock", "blockquote"]);

/** A note's TipTap doc as plain paragraphs for the read view (lists flatten to one line per item). */
export function docParagraphs(doc: TipTapDocument | null | undefined): string[] {
  const out: string[] = [];
  const walk = (n: Node) => {
    if (n.type && BLOCKS.has(n.type)) {
      const text = textOf(n).trim();
      if (text) out.push(text);
      return;
    }
    (n.content ?? []).forEach(walk);
  };
  if (doc) walk(doc as Node);
  return out;
}

export interface SearchRow {
  key: string;
  kind: "task" | "project" | "area" | "resource";
  title: string;
  /** Screen it opens; tasks open the task sheet instead */
  href?: string;
  note?: string;
  task?: Task;
}

/** GET /search results as one list: tasks, projects, areas, resources. Archived items open the Archive. */
export function searchRows(r: SearchResults): SearchRow[] {
  return [
    ...r.tasks.map((t) => ({ key: `t:${t.id}`, kind: "task" as const, title: t.title, task: t, note: t.status === "done" ? "Done" : undefined })),
    ...r.projects.map((p) => ({
      key: `p:${p.id}`,
      kind: "project" as const,
      title: p.name,
      href: p.status === "archived" ? "/archive" : "/projects",
      note: p.status === "archived" ? "Archived" : undefined,
    })),
    ...r.areas.map((a) => ({
      key: `a:${a.id}`,
      kind: "area" as const,
      title: a.name,
      href: a.status === "archived" ? "/archive" : `/areas/${a.id}`,
      note: a.status === "archived" ? "Archived" : undefined,
    })),
    ...r.resources.map((x) => ({ key: `r:${x.id}`, kind: "resource" as const, title: x.title, href: `/resources/${x.id}` })),
  ];
}
