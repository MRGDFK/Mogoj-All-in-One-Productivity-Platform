import { test } from "node:test";
import assert from "node:assert/strict";
import type { Task } from "@mogoj/shared";
import type { TaskRow } from "./outbox";
import { agenda, dayTitle, groupTasks, matchesFilter, movePatch, postponeKey, summaryLine, tasksSummary, weekDays } from "./agenda";

const TODAY = "2026-12-30"; // a Wednesday
const row = (id: string, due: string | null, extra: Partial<Task> = {}): TaskRow => {
  const task = { id, title: id, status: "todo", priority: "medium", dueDate: due && `${due}T12:00:00.000Z`, projectId: null, areaId: null, ...extra } as Task;
  return { key: id, task, base: task, sync: "synced" };
};
const ids = (rows: TaskRow[]) => rows.map((r) => r.task.id);

test("a day shows its own tasks: urgent first, finished ones last", () => {
  const rows = [row("later", "2027-01-02"), row("done", TODAY, { status: "done" }), row("low", TODAY, { priority: "low" }), row("crit", TODAY, { priority: "critical" })];
  assert.deepEqual(ids(agenda(rows, TODAY, TODAY).day), ["crit", "low", "done"]);
  assert.deepEqual(ids(agenda(rows, "2027-01-02", TODAY).day), ["later"]);
});

test("overdue is open work from before today, oldest first; finished tasks are not overdue", () => {
  const rows = [row("yesterday", "2026-12-29"), row("old", "2026-12-01"), row("doneOld", "2026-12-01", { status: "done" }), row("none", null)];
  assert.deepEqual(ids(agenda(rows, TODAY, TODAY).overdue), ["old", "yesterday"]);
});

test("coming up is the next six days, soonest first, without today", () => {
  const rows = [row("today", TODAY), row("in6", "2027-01-05"), row("in1", "2026-12-31"), row("in7", "2027-01-06"), row("done", "2026-12-31", { status: "done" })];
  assert.deepEqual(ids(agenda(rows, TODAY, TODAY).upcoming), ["in1", "in6"]);
});

test("the week strip starts today and counts open tasks per day", () => {
  const days = weekDays([row("a", TODAY), row("b", TODAY, { status: "done" }), row("c", "2027-01-01")], TODAY);
  assert.deepEqual(days.map((d) => d.day), [30, 31, 1, 2, 3, 4, 5]);
  assert.deepEqual(days.map((d) => d.weekday), ["Wed", "Thu", "Fri", "Sat", "Sun", "Mon", "Tue"]);
  assert.deepEqual(days.map((d) => d.open), [1, 0, 1, 0, 0, 0, 0]);
});

test("a day is named the way you'd say it", () => {
  assert.equal(dayTitle(TODAY, TODAY), "Today");
  assert.equal(dayTitle("2026-12-31", TODAY), "Tomorrow");
  assert.equal(dayTitle("2027-01-02", TODAY), "Saturday, January 2");
});

test("the summary says only what needs you", () => {
  assert.equal(summaryLine({ overdue: 2, today: 1, inbox: 6 }), "2 overdue · 1 due today · 6 in inbox");
  assert.equal(summaryLine({ overdue: 0, today: 0, inbox: 0 }), "Nothing due today");
});

test("the Tasks line counts open, overdue and critical work, not finished tasks", () => {
  const rows = [row("late", "2026-12-01"), row("crit", null, { priority: "critical" }), row("done", "2026-12-01", { status: "done", priority: "critical" })];
  assert.equal(tasksSummary(rows, TODAY), "2 open · 1 overdue · 1 critical");
  assert.equal(tasksSummary([row("a", TODAY)], TODAY), "1 open");
});

test("by date: overdue to no date, empty groups left out, done always last", () => {
  const rows = [row("d", TODAY, { status: "done" }), row("n", null), row("o", "2026-12-01"), row("t", TODAY), row("m", "2026-12-31"), row("w", "2027-01-04"), row("l", "2027-03-01")];
  assert.deepEqual(groupTasks(rows, "date", TODAY).map((g) => [g.title, ids(g.data)]), [
    ["Overdue", ["o"]],
    ["Today", ["t"]],
    ["Tomorrow", ["m"]],
    ["Next 7 days", ["w"]],
    ["Later", ["l"]],
    ["No date", ["n"]],
    ["Done", ["d"]],
  ]);
});

test("by status, priority and project", () => {
  const place = { id: "p1", name: "Garden", color: "#fff", icon: "Rocket" };
  const rows = [row("a", null, { priority: "low" }), row("b", null, { status: "in_progress", priority: "critical", projectId: "p1", project: place }), row("c", null, { status: "done" })];
  assert.deepEqual(groupTasks(rows, "status", TODAY).map((g) => g.title), ["In progress", "To do", "Done"]);
  assert.deepEqual(groupTasks(rows, "priority", TODAY).map((g) => g.title), ["Critical", "Low", "Done"]);
  assert.deepEqual(groupTasks(rows, "project", TODAY).map((g) => g.title), ["Garden", "No project", "Done"]);
});

test("filters: an area includes its projects' tasks; priorities are any of", () => {
  const t = row("a", null, { areaId: "a1", projectId: "p1", priority: "high" }).task;
  assert.equal(matchesFilter(t, {}), true);
  assert.equal(matchesFilter(t, { areaId: "a1" }), true);
  assert.equal(matchesFilter(t, { areaId: "a2" }), false);
  assert.equal(matchesFilter(t, { priorities: ["high", "critical"] }), true);
  assert.equal(matchesFilter(t, { priorities: ["low"] }), false);
});

test("postponing late, undated or today's work means tomorrow; later work slips one day", () => {
  assert.equal(postponeKey(row("a", "2026-12-01").task, TODAY), "2026-12-31");
  assert.equal(postponeKey(row("a", null).task, TODAY), "2026-12-31");
  assert.equal(postponeKey(row("a", TODAY).task, TODAY), "2026-12-31");
  assert.equal(postponeKey(row("a", "2026-12-31").task, TODAY), "2027-01-01");
});

test("moving a task moves its reminder by the same days, and leaves a task without one alone", () => {
  assert.deepEqual(movePatch(row("a", TODAY).task, "2026-12-31"), { dueDate: "2026-12-31T12:00:00.000Z" });
  const remindAt = new Date(2026, 11, 30, 9, 0).toISOString();
  assert.deepEqual(movePatch(row("a", TODAY, { remindAt }).task, "2026-12-31"), {
    dueDate: "2026-12-31T12:00:00.000Z",
    remindAt: new Date(2026, 11, 31, 9, 0).toISOString(),
  });
  assert.deepEqual(movePatch(row("a", TODAY).task, null), { dueDate: null });
});
