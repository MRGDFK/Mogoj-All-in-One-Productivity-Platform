import { test } from "node:test";
import assert from "node:assert/strict";
import type { Task } from "@mogoj/shared";
import { ApiRequestError } from "./apiClient";
import {
  applyRebases,
  applyTaskEdits,
  discardOp,
  flushQueue,
  newCaptureOp,
  newTaskPatchOp,
  rebaseOp,
  type Op,
} from "./outbox";

const NOW = 1_000_000;
const V0 = "2026-11-29T10:00:00.000Z";
const V1 = "2026-11-29T10:05:00.000Z";
const V2 = "2026-11-29T10:06:00.000Z";
const eid = (n: number) => `22222222-0000-4000-8000-${String(n).padStart(12, "0")}`;
const task = (id: string, extra: Partial<Task> = {}): Task =>
  ({ id, title: `task ${id}`, status: "todo", priority: "medium", dueDate: null, updatedAt: V0, ...extra }) as Task;
const edit = (n: number, patch: Parameters<typeof newTaskPatchOp>[1], t = task("t1")) =>
  newTaskPatchOp(t, patch, eid(n), NOW + n);

test("newTaskPatchOp records the task version it was based on", () => {
  const op = edit(1, { status: "done" });
  assert.equal(op.kind, "taskPatch");
  assert.equal(op.taskId, "t1");
  assert.equal(op.baseUpdatedAt, V0);
  assert.deepEqual(op.patch, { status: "done" });
});

test("newTaskPatchOp validates with the shared schema and refuses empty edits", () => {
  assert.throws(() => edit(1, {}));
  assert.throws(() => edit(1, { title: "" }));
  assert.throws(() => edit(1, { status: "nope" as never }));
  assert.doesNotThrow(() => edit(1, { dueDate: null }));
});

test("flushQueue sends an edit and rebases later edits of the same task onto the new version", async () => {
  const sent: Op[] = [];
  const queue: Op[] = [edit(1, { status: "in_progress" }), edit(2, { priority: "high" })];
  const versions = [V1, V2];
  const r = await flushQueue(
    queue,
    async (op) => {
      sent.push(op);
      return versions.shift();
    },
    NOW + 10,
  );
  assert.deepEqual(r.queue, []);
  assert.equal(sent[1]!.kind === "taskPatch" && sent[1]!.baseUpdatedAt, V1);
  assert.deepEqual(r.rebases, [
    { taskId: "t1", from: V0, to: V1 },
    { taskId: "t1", from: V1, to: V2 },
  ]);
});

test("rebasing only touches edits of the same task based on the same version", async () => {
  const other = edit(2, { priority: "high" }, task("t2"));
  const r = await flushQueue([edit(1, { status: "done" }), other], async (op) => (op.id === eid(1) ? V1 : V2), NOW + 10);
  assert.deepEqual(r.rebases, [
    { taskId: "t1", from: V0, to: V1 },
    { taskId: "t2", from: V0, to: V2 },
  ]);
});

test("applyRebases moves edits queued during a flush onto the version we just wrote", () => {
  const queued: Op[] = [edit(3, { title: "renamed" }), edit(4, { title: "x" }, task("t2")), newCaptureOp({ title: "idea" }, eid(9), NOW)];
  const out = applyRebases(queued, [{ taskId: "t1", from: V0, to: V1 }]);
  assert.equal(out[0]!.kind === "taskPatch" && out[0]!.baseUpdatedAt, V1);
  assert.equal(out[1]!.kind === "taskPatch" && out[1]!.baseUpdatedAt, V0);
  assert.deepEqual(out[2], queued[2]);
});

test("a 409 conflict fails the edit and remembers the status", async () => {
  const r = await flushQueue(
    [edit(1, { status: "done" })],
    async () => {
      throw new ApiRequestError(409, "This task was changed elsewhere");
    },
    NOW + 10,
  );
  assert.equal(r.queue[0]!.failed, true);
  assert.equal(r.queue[0]!.status, 409);
  assert.equal(r.queue[0]!.error, "This task was changed elsewhere");
});

test("rebaseOp ('keep mine') retries a failed edit on top of the server's current version", () => {
  const failed: Op = { ...edit(1, { status: "done" }), failed: true, status: 409, error: "changed", attempts: 2 };
  const [op] = rebaseOp([failed], eid(1), V2, NOW + 50);
  assert.equal(op!.kind === "taskPatch" && op!.baseUpdatedAt, V2);
  assert.equal(op!.failed, undefined);
  assert.equal(op!.status, undefined);
  assert.equal(op!.error, undefined);
  assert.equal(op!.attempts, 0);
  assert.equal(op!.nextAttemptAt, NOW + 50);
});

test("applyTaskEdits shows pending edits applied in order, and failed ones with their error", () => {
  const queue: Op[] = [
    edit(1, { status: "in_progress" }),
    edit(2, { status: "done", dueDate: "2026-12-24T12:00:00.000Z" }),
    { ...edit(3, { title: "lost" }, task("t2")), failed: true, status: 409, error: "This task was changed elsewhere" },
  ];
  const rows = applyTaskEdits([task("t1"), task("t2"), task("t3")], queue);
  assert.deepEqual(
    rows.map((r) => [r.task.id, r.task.status, r.task.title, r.sync]),
    [
      ["t1", "done", "task t1", "pending"],
      ["t2", "todo", "task t2", "failed"],
      ["t3", "todo", "task t3", "synced"],
    ],
  );
  assert.equal(rows[0]!.task.dueDate, "2026-12-24T12:00:00.000Z");
  assert.equal(rows[1]!.opId, eid(3));
  assert.equal(rows[1]!.status, 409);
});

test("discarding a failed edit ('use theirs') shows the server version again", () => {
  const failed: Op = { ...edit(1, { status: "done" }), failed: true, status: 409 };
  const rows = applyTaskEdits([task("t1")], discardOp([failed], eid(1)));
  assert.deepEqual([rows[0]!.task.status, rows[0]!.sync], ["todo", "synced"]);
});

test("a Repeat edit is validated, queued and shown; null stops the repeat", () => {
  const weekly = { freq: "weekly" as const, interval: 1, basis: "due" as const };
  const op = edit(1, { recurrence: weekly });
  assert.deepEqual(applyTaskEdits([task("t1")], [op])[0]!.task.recurrence, weekly);
  assert.equal(applyTaskEdits([task("t1", { recurrence: weekly })], [edit(2, { recurrence: null })])[0]!.task.recurrence, null);
  assert.throws(() => edit(3, { recurrence: { freq: "hourly" } as never }));
});

test("a reminder edit is validated, queued and shown; null clears it", () => {
  const at = "2026-12-03T08:30:00.000Z";
  assert.equal(applyTaskEdits([task("t1")], [edit(1, { remindAt: at })])[0]!.task.remindAt, at);
  assert.equal(applyTaskEdits([task("t1", { remindAt: at })], [edit(2, { remindAt: null })])[0]!.task.remindAt, null);
  assert.throws(() => edit(3, { remindAt: "next tuesday" }));
});
