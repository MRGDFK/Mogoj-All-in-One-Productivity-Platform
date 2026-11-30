import { test } from "node:test";
import assert from "node:assert/strict";
import { openTaskQueue } from "./openTasks";

type T = Parameters<typeof openTaskQueue>[0][number];
const task = (id: string, over: Partial<T> = {}): T =>
  ({ id, status: "todo", priority: "medium", dueDate: null, createdAt: "2026-11-01T10:00:00.000Z", ...over }) as T;

test("done tasks are left out", () => {
  const r = openTaskQueue([task("a", { status: "done" }), task("b")], 10);
  assert.deepEqual(r.map((t) => t.id), ["b"]);
});

test("dated tasks come first, earliest due day first", () => {
  const r = openTaskQueue(
    [task("later", { dueDate: "2026-12-05T12:00:00.000Z" }), task("undated"), task("soon", { dueDate: "2026-12-01T12:00:00.000Z" })],
    10,
  );
  assert.deepEqual(r.map((t) => t.id), ["soon", "later", "undated"]);
});

test("same due day or undated: higher priority first, then newest", () => {
  const r = openTaskQueue(
    [
      task("old-med"),
      task("new-med", { createdAt: "2026-11-20T10:00:00.000Z" }),
      task("crit", { priority: "critical" }),
      task("low", { priority: "low" }),
    ],
    10,
  );
  assert.deepEqual(r.map((t) => t.id), ["crit", "new-med", "old-med", "low"]);
});

test("caps the list at the limit", () => {
  const r = openTaskQueue([task("a"), task("b"), task("c")], 2);
  assert.equal(r.length, 2);
});

test("quick tasks (no area, no project) are included like any other", () => {
  const r = openTaskQueue([task("q", { areaId: null, projectId: null } as Partial<T>)], 10);
  assert.deepEqual(r.map((t) => t.id), ["q"]);
});
