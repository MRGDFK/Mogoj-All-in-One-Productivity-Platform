import { test } from "node:test";
import assert from "node:assert/strict";
import type { TaskRow } from "./outbox";
import { groupProjects, projectCounts, type ListedProject } from "./projects";

const p = (id: string, area: string | null, extra: Partial<ListedProject> = {}): ListedProject =>
  ({
    id,
    name: `project ${id}`,
    status: "active",
    area: area ? { id: `a-${area}`, name: area } : null,
    totalTasks: 0,
    completedTasks: 0,
    ...extra,
  }) as ListedProject;

test("groupProjects groups by area, areas alphabetically, keeping the server order inside each", () => {
  const sections = groupProjects([p("1", "Work"), p("2", "Personal"), p("3", "Work")]);
  assert.deepEqual(
    sections.map((s) => [s.title, s.data.map((x) => x.id)]),
    [
      ["Personal", ["2"]],
      ["Work", ["1", "3"]],
    ],
  );
});

test("archived projects are left out", () => {
  const sections = groupProjects([p("1", "Work"), p("2", "Work", { status: "archived" })]);
  assert.deepEqual(sections[0]!.data.map((x) => x.id), ["1"]);
});

test("an area with only archived projects disappears", () => {
  assert.deepEqual(groupProjects([p("1", "Old", { status: "archived" })]), []);
});

test("counts done and all tasks per project from the rows on screen, quick tasks left out", () => {
  const row = (projectId: string | null, status = "todo") => ({ task: { projectId, status } }) as unknown as TaskRow;
  const counts = projectCounts([row("p1"), row("p1", "done"), row("p2"), row(null, "done")]);
  assert.deepEqual([...counts], [
    ["p1", { done: 1, total: 2 }],
    ["p2", { done: 0, total: 1 }],
  ]);
});
