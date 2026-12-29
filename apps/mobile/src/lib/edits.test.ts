import { test } from "node:test";
import assert from "node:assert/strict";
import type { Task } from "@mogoj/shared";
import type { ListedProject } from "./projects";
import { ApiRequestError } from "./apiClient";
import {
  addTaskPatch,
  applyProjectEdits,
  attentionItems,
  discardOp,
  findRow,
  flushQueue,
  newCreateOp,
  newDeleteOp,
  newProjectPatchOp,
  newTaskPatchOp,
  taskRows,
  type Op,
} from "./outbox";

const NOW = 1_000_000;
const V0 = "2026-12-29T10:00:00.000Z";
const V1 = "2026-12-29T10:05:00.000Z";
const uid = (n: number) => `33333333-0000-4000-8000-${String(n).padStart(12, "0")}`;
const P1 = "cmproj00000000000000000001";
const A1 = "cmarea00000000000000000001";
const task = (id: string, extra: Partial<Task> = {}): Task =>
  ({ id, title: `task ${id}`, status: "todo", priority: "medium", dueDate: null, projectId: null, areaId: null, updatedAt: V0, subtasks: [], ...extra }) as Task;
const project = (id: string, extra: object = {}) => ({ id, name: id, status: "active", totalTasks: 0, completedTasks: 0, ...extra }) as unknown as ListedProject;
const created = (n: number, input: Record<string, unknown> = { title: "New", priority: "high" }) => newCreateOp("task", input, uid(n), NOW + n);

test("moving a task and writing its notes are task edits like any other", () => {
  const notes = { type: "doc" as const, content: [{ type: "paragraph" }] };
  const op = newTaskPatchOp(task("t1"), { projectId: P1, areaId: A1, description: notes }, uid(1), NOW);
  const row = taskRows([task("t1", { project: { id: "old", name: "Old", color: "#000000", icon: "Rocket" } })], [op])[0]!;
  assert.equal(row.task.projectId, P1);
  assert.deepEqual(row.task.description, notes);
  // The embedded name belonged to the old project
  assert.equal(row.task.project, undefined);
  assert.throws(() => newTaskPatchOp(task("t1"), { projectId: "nope" }, uid(1), NOW));
});

test("a deleted task disappears at once, and comes back with its error if the server refuses", () => {
  const op = newDeleteOp("task", { id: "t1", title: "task t1" }, uid(1), NOW);
  assert.deepEqual(taskRows([task("t1"), task("t2")], [op]).map((r) => r.task.id), ["t2"]);
  const refused = taskRows([task("t1")], [{ ...op, failed: true, error: "No" }]);
  assert.deepEqual([refused[0]!.sync, refused[0]!.error, refused[0]!.opId], ["failed", "No", uid(1)]);
  assert.equal(attentionItems([{ ...op, failed: true }])[0]!.action, "Delete task");
});

test("tasks made on the phone come first and can be edited before they sync", () => {
  const row = taskRows([task("t1")], [created(1)])[0]!;
  assert.deepEqual([row.task.id, row.task.title, row.task.priority, row.sync], [uid(1), "New", "high", "pending"]);
  const edit = newTaskPatchOp(row.base, { title: "Renamed" }, uid(2), NOW + 5);
  assert.equal(taskRows([], [created(1), edit])[0]!.task.title, "Renamed");
});

test("an edit made before the task synced follows it to its server id and version", async () => {
  const c = created(1);
  const edit = newTaskPatchOp(taskRows([], [c])[0]!.base, { title: "Renamed" }, uid(2), NOW + 5);
  const sent: Op[] = [];
  const r = await flushQueue(
    [c, edit],
    async (op) => {
      sent.push(op);
      return op.kind === "create" ? { id: "srv1", updatedAt: V0 } : V1;
    },
    NOW + 10,
  );
  assert.deepEqual(r.queue, []);
  const second = sent[1]!;
  assert.deepEqual(second.kind === "taskPatch" && [second.taskId, second.baseUpdatedAt], ["srv1", V0]);
});

test("a subtask added to an unsynced task, or a delete of it, follows it too", async () => {
  const c = created(1);
  const sub = created(2, { title: "Step", parentTaskId: uid(1) });
  const del = newDeleteOp("task", { id: uid(1), title: "New" }, uid(3), NOW + 5);
  const sent: Op[] = [];
  await flushQueue([c, sub, del], async (op) => (sent.push(op), op.kind === "create" ? { id: `srv-${op.id}`, updatedAt: V0 } : undefined), NOW + 10);
  assert.equal(sent[1]!.kind === "create" && sent[1]!.input.parentTaskId, `srv-${uid(1)}`);
  assert.equal(sent[2]!.kind === "delete" && sent[2]!.targetId, `srv-${uid(1)}`);
});

test("edits of a task the server refused aren't sent, and go away with it", async () => {
  const c: Op = { ...created(1), failed: true, error: "Invalid areaId" };
  const edit = newTaskPatchOp(task(uid(1), { updatedAt: "" }), { title: "x" }, uid(2), NOW);
  const r = await flushQueue([c, edit], async () => assert.fail("must not send"), NOW + 10);
  assert.deepEqual(r.queue.map((o) => o.failed), [true, true]);
  assert.deepEqual(discardOp(r.queue, uid(1)), []);
});

test("subtasks: pending ones show after the server's, edits and deletes apply, and none leak into the list", () => {
  const parent = task("t1", { subtasks: [task("s1", { parentTaskId: "t1" }), task("s2", { parentTaskId: "t1" })] });
  const queue: Op[] = [
    created(1, { title: "Step 3", parentTaskId: "t1" }),
    newTaskPatchOp(task("s1"), { status: "done" }, uid(2), NOW),
    newDeleteOp("task", { id: "s2", title: "" }, uid(3), NOW),
  ];
  const rows = taskRows([parent], queue);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0]!.task.subtasks!.map((s) => [s.title, s.status]), [["task s1", "done"], ["Step 3", "todo"]]);
});

test("a created task the server already lists isn't shown twice", () => {
  assert.equal(taskRows([{ ...task("srv1"), clientId: uid(1) } as Task], [created(1)]).length, 1);
});

test("quick edits of one task merge into the waiting one, never into one that is being sent or was refused", () => {
  const first = newTaskPatchOp(task("t1"), { title: "a" }, uid(1), NOW);
  const second = newTaskPatchOp(task("t1"), { title: "ab", priority: "high" }, uid(2), NOW + 1);
  const merged = addTaskPatch([first], second, false);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0]!.kind === "taskPatch" && merged[0]!.patch, { title: "ab", priority: "high" });
  assert.equal(addTaskPatch([first], second, true).length, 2);
  assert.equal(addTaskPatch([{ ...first, failed: true }], second, false).length, 2);
  // Something else happened to this task in between: order matters, so don't merge across it
  assert.equal(addTaskPatch([first, newDeleteOp("task", { id: "t1", title: "" }, uid(3), NOW)], second, false).length, 3);
});

test("project edits show at once, deletes hide it, and both are named in Needs attention", () => {
  const edit = newProjectPatchOp({ id: "p1", name: "Garden" }, { status: "completed", endDate: V0 }, uid(1), NOW);
  assert.deepEqual(applyProjectEdits([project("p1"), project("p2")], [edit]).map((p) => p.status), ["completed", "active"]);
  const del = newDeleteOp("project", { id: "p1", title: "Garden" }, uid(2), NOW);
  assert.deepEqual(applyProjectEdits([project("p1"), project("p2")], [edit, del]).map((p) => p.id), ["p2"]);
  assert.deepEqual(applyProjectEdits([project("p1")], [{ ...edit, failed: true }]).map((p) => p.status), ["active"]);
  assert.deepEqual(attentionItems([{ ...edit, failed: true }, { ...del, failed: true }]).map((i) => [i.title, i.action]), [
    ["Garden", "Project edit"],
    ["Garden", "Delete project"],
  ]);
  assert.throws(() => newProjectPatchOp({ id: "p1", name: "Garden" }, { name: "" }, uid(1), NOW));
  assert.throws(() => newProjectPatchOp({ id: "p1", name: "Garden" }, {}, uid(1), NOW));
});

test("tasks of a deleted project go with it", () => {
  const del = newDeleteOp("project", { id: P1, title: "Garden" }, uid(2), NOW);
  assert.deepEqual(taskRows([task("t1", { projectId: P1 }), task("t2")], [del]).map((r) => r.task.id), ["t2"]);
});

test("a server refusal of a project edit is kept for the user", async () => {
  const edit = newProjectPatchOp({ id: "p1", name: "Garden" }, { status: "completed" }, uid(1), NOW);
  const r = await flushQueue([edit], async () => Promise.reject(new ApiRequestError(404, "Project not found")), NOW + 1);
  assert.deepEqual([r.queue[0]!.failed, r.queue[0]!.status], [true, 404]);
});

test("a task opened before it synced is still found once the server has given it an id", () => {
  const rows = taskRows([{ ...task("srv1"), clientId: uid(1) } as Task], []);
  assert.equal(findRow(rows, uid(1))?.task.id, "srv1");
  assert.equal(findRow(rows, "srv1")?.task.id, "srv1");
  assert.equal(findRow(rows, "other"), undefined);
});
