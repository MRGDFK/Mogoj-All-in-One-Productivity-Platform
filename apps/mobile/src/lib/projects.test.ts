import { test } from "node:test";
import assert from "node:assert/strict";
import { groupProjects, type ListedProject } from "./projects";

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

test("progress is the share of top-level tasks done (0 when there are none)", () => {
  const [s] = groupProjects([p("1", "Work", { totalTasks: 4, completedTasks: 1 }), p("2", "Work")]);
  assert.deepEqual(s!.data.map((x) => x.progress), [0.25, 0]);
});
