import { test } from "node:test";
import assert from "node:assert/strict";
import type { TaskRow } from "./outbox";
import { groupProjects, projectCounts, projectsSummary, type ListedProject } from "./projects";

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

const task = (title: string, projectId: string | null, extra: object = {}) =>
  ({ task: { title, projectId, status: "todo", priority: "medium", dueDate: null, ...extra } }) as unknown as TaskRow;

test("counts done and all tasks per project from the rows on screen, quick tasks left out", () => {
  const counts = projectCounts([task("a", "p1"), task("b", "p1", { status: "done" }), task("c", "p2"), task("d", null, { status: "done" })]);
  assert.deepEqual([...counts], [
    ["p1", { done: 1, total: 2, next: "a" }],
    ["p2", { done: 0, total: 1, next: "c" }],
  ]);
});

test("the next task is the soonest due, then the most urgent; none when all are done", () => {
  const counts = projectCounts([
    task("undated", "p1", { priority: "critical" }),
    task("due", "p1", { dueDate: "2027-01-02T12:00:00.000Z" }),
    task("low", "p2", { priority: "low" }),
    task("high", "p2", { priority: "high" }),
    task("done", "p3", { status: "done" }),
  ]);
  assert.deepEqual(["p1", "p2", "p3"].map((id) => counts.get(id)!.next), ["due", "high", undefined]);
});

test("the Projects line counts active projects and their tasks only", () => {
  const projects = [p("p1", "Work"), p("p2", "Work"), p("p3", "Work", { status: "completed" })];
  const counts = projectCounts([task("a", "p1"), task("b", "p1", { status: "done" }), task("c", "p3", { status: "done" })]);
  assert.equal(projectsSummary(projects, counts), "2 active · 1 of 2 tasks done");
  assert.equal(projectsSummary(projects, new Map()), "2 active");
});
