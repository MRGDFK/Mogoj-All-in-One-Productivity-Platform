import { test } from "node:test";
import assert from "node:assert/strict";
import { groupTasksByDue, taskCounts } from "./taskGroups";

const today = "2026-12-30";
const task = (id: string, due: string | null, extra: { status?: "todo" | "done"; priority?: "critical" | "low" } = {}) => ({
  id,
  dueDate: due && `${due}T12:00:00.000Z`,
  status: extra.status ?? ("todo" as const),
  priority: extra.priority ?? ("medium" as const),
});

test("groups by due day, across a year end, in reading order", () => {
  const groups = groupTasksByDue(
    [
      task("none", null),
      task("later", "2027-01-06"),
      task("lastOfWeek", "2027-01-05"),
      task("tomorrow", "2026-12-31"),
      task("today", "2026-12-30"),
      task("late", "2026-12-29"),
    ],
    today,
  );
  assert.deepEqual(
    groups.map((g) => [g.key, g.tasks.map((t) => t.id)]),
    [
      ["overdue", ["late"]],
      ["today", ["today"]],
      ["tomorrow", ["tomorrow"]],
      ["week", ["lastOfWeek"]],
      ["later", ["later"]],
      ["none", ["none"]],
    ],
  );
});

test("finished tasks are one last group, never overdue, and the given order is kept", () => {
  const groups = groupTasksByDue([task("b", null), task("old", "2026-01-01", { status: "done" }), task("a", null)], today);
  assert.deepEqual(groups.map((g) => [g.title, g.tasks.map((t) => t.id)]), [["No date", ["b", "a"]], ["Done", ["old"]]]);
  assert.deepEqual(groupTasksByDue([], today), []);
});

test("taskCounts ignores finished tasks", () => {
  const counts = taskCounts(
    [
      task("1", "2026-12-01", { priority: "critical" }),
      task("2", "2026-12-30"),
      task("3", null),
      task("4", "2026-12-01", { status: "done", priority: "critical" }),
    ],
    today,
  );
  assert.deepEqual(counts, { total: 4, open: 3, overdue: 1, today: 1, critical: 1 });
});
