import { test } from "node:test";
import assert from "node:assert/strict";
import type { InboxItem } from "@mogoj/shared";
import { ApiRequestError } from "./apiClient";
import {
  buildProcessInput,
  discardOp,
  flushQueue,
  mergeInbox,
  newCaptureOp,
  newProcessOp,
  type Op,
} from "./outbox";

const NOW = 1_000_000;
const AREA = "cmarea00000000000000000001";
const PROJECT = "cmproj00000000000000000001";
const cid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const pid = (n: number) => `11111111-0000-4000-8000-${String(n).padStart(12, "0")}`;
const item = (id: string, clientId: string | null, title = id): InboxItem =>
  ({ id, title, clientId, status: "captured", createdAt: "2026-11-29T00:00:00.000Z" }) as InboxItem;
const capture = (n: number) => newCaptureOp({ title: `idea ${n}` }, cid(n), NOW - 100 + n);
const toTask = { target: "task", areaId: AREA } as const;

// buildProcessInput mirrors the web Process modal's rules.

test("buildProcessInput: discard needs nothing", () => {
  assert.deepEqual(buildProcessInput("discard", "", ""), { input: { target: "discard" } });
});

test("buildProcessInput: a new project needs an area", () => {
  assert.deepEqual(buildProcessInput("project", "", ""), { error: "Choose an area for the new project" });
  assert.deepEqual(buildProcessInput("project", AREA, PROJECT), { input: { target: "project", areaId: AREA } });
});

test("buildProcessInput: a task or a resource may skip area and project (quick task, loose note)", () => {
  assert.deepEqual(buildProcessInput("task", "", ""), { input: { target: "task" } });
  assert.deepEqual(buildProcessInput("resource", "", ""), { input: { target: "resource" } });
});

test("buildProcessInput: task and resource take a project or an area, and a project wins", () => {
  for (const target of ["task", "resource"] as const) {
    assert.deepEqual(buildProcessInput(target, AREA, ""), { input: { target, areaId: AREA } });
    assert.deepEqual(buildProcessInput(target, AREA, PROJECT), { input: { target, projectId: PROJECT } });
    assert.deepEqual(buildProcessInput(target, "", PROJECT), { input: { target, projectId: PROJECT } });
  }
});

test("buildProcessInput: a task's captured place is cleared only when the user removed it", () => {
  const captured = { areaId: AREA, projectId: PROJECT };
  assert.deepEqual(buildProcessInput("task", "", "", captured), { input: { target: "task", areaId: null, projectId: null } });
  assert.deepEqual(buildProcessInput("task", AREA, "", captured), { input: { target: "task", areaId: AREA, projectId: null } });
  assert.deepEqual(buildProcessInput("task", AREA, PROJECT, captured), { input: { target: "task", projectId: PROJECT } });
  assert.deepEqual(buildProcessInput("task", "", "", {}), { input: { target: "task" } });
  assert.deepEqual(buildProcessInput("resource", "", "", captured), { input: { target: "resource" } });
});

test("newProcessOp validates the input with the shared schema", () => {
  const op = newProcessOp({ itemId: "cmitem00000000000000000001" }, "idea", toTask, pid(1), NOW);
  assert.equal(op.kind, "process");
  assert.deepEqual(op.input, toTask);
  assert.throws(() => newProcessOp({ itemId: "x" }, "idea", { target: "task", areaId: "not-a-cuid" }, pid(1), NOW));
});

// Queue: a process op queued behind the offline capture it belongs to.

test("flushQueue hands the synced capture's server id to the process op behind it", async () => {
  const sent: Op[] = [];
  const queue: Op[] = [capture(1), newProcessOp({ clientId: cid(1) }, "idea 1", toTask, pid(1), NOW)];
  const r = await flushQueue(
    queue,
    async (op) => {
      sent.push(op);
      return op.kind === "capture" ? "cmserver0000000000000001" : undefined;
    },
    NOW,
  );
  assert.deepEqual(r.queue, []);
  assert.equal(sent[1]!.kind, "process");
  assert.equal(sent[1]!.kind === "process" && sent[1]!.ref.itemId, "cmserver0000000000000001");
});

test("a process op keeps the resolved id when it has to retry", async () => {
  const queue: Op[] = [capture(1), newProcessOp({ clientId: cid(1) }, "idea 1", toTask, pid(1), NOW)];
  const r = await flushQueue(
    queue,
    async (op) => {
      if (op.kind === "process") throw new ApiRequestError(0, "offline");
      return "cmserver0000000000000001";
    },
    NOW,
  );
  assert.equal(r.queue.length, 1);
  const left = r.queue[0]!;
  assert.equal(left.kind === "process" && left.ref.itemId, "cmserver0000000000000001");
  assert.equal(left.attempts, 1);
});

test("a process op behind a failed capture fails with a clear message instead of hanging", async () => {
  let calls = 0;
  const queue: Op[] = [
    { ...capture(1), failed: true, error: "Validation failed" },
    newProcessOp({ clientId: cid(1) }, "idea 1", toTask, pid(1), NOW),
  ];
  const r = await flushQueue(queue, async () => void calls++, NOW);
  assert.equal(calls, 0);
  assert.equal(r.queue[1]!.failed, true);
  assert.match(r.queue[1]!.error!, /capture/i);
});

test("a 409 on processing (already processed elsewhere) is a permanent failure", async () => {
  const r = await flushQueue(
    [newProcessOp({ itemId: "cmitem00000000000000000001" }, "idea", toTask, pid(1), NOW)],
    async () => {
      throw new ApiRequestError(409, "This inbox item has already been processed into a project");
    },
    NOW,
  );
  assert.equal(r.queue[0]!.failed, true);
  assert.equal(r.queue[0]!.error, "This inbox item has already been processed into a project");
});

// Inbox list: processed items leave the list right away.

test("mergeInbox hides an item with a pending process op (server item or offline capture)", () => {
  const queue: Op[] = [
    capture(2),
    newProcessOp({ clientId: cid(2) }, "idea 2", toTask, pid(2), NOW),
    newProcessOp({ itemId: "s1" }, "from web", toTask, pid(1), NOW),
  ];
  const rows = mergeInbox([item("s1", null, "from web"), item("s2", null, "keep me")], queue);
  assert.deepEqual(rows.map((r) => r.key), ["s2"]);
});

test("mergeInbox matches a process op by clientId once the capture is on the server", () => {
  const rows = mergeInbox([item("s9", cid(3), "idea 3")], [newProcessOp({ clientId: cid(3) }, "idea 3", toTask, pid(3), NOW)]);
  assert.deepEqual(rows, []);
});

test("mergeInbox brings a failed process back with its error and the op id to retry or discard", () => {
  const failed = { ...newProcessOp({ itemId: "s1" }, "from web", toTask, pid(1), NOW), failed: true, error: "Conflict" };
  const [row] = mergeInbox([item("s1", null, "from web")], [failed]);
  assert.equal(row!.sync, "failed");
  assert.equal(row!.error, "Conflict");
  assert.equal(row!.opId, pid(1));
  assert.deepEqual(row!.ref, { itemId: "s1" });
});

test("rows carry the reference used to process them", () => {
  const rows = mergeInbox([item("s1", cid(7), "web")], [capture(1)]);
  assert.deepEqual(rows[0]!.ref, { clientId: cid(1) });
  assert.equal(rows[0]!.opId, cid(1));
  assert.deepEqual(rows[1]!.ref, { itemId: "s1", clientId: cid(7) });
});

test("discardOp on a capture also drops the process op waiting on it", () => {
  const queue: Op[] = [capture(1), newProcessOp({ clientId: cid(1) }, "idea 1", toTask, pid(1), NOW), capture(2)];
  assert.deepEqual(discardOp(queue, cid(1)).map((o) => o.id), [cid(2)]);
  assert.deepEqual(discardOp(queue, pid(1)).map((o) => o.id), [cid(1), cid(2)]);
});
