import { test } from "node:test";
import assert from "node:assert/strict";
import type { Task } from "@mogoj/shared";
import { attentionItems, newCaptureOp, newProcessOp, newTaskPatchOp, type Op } from "./outbox";

const NOW = 1_000_000;
const AREA = "cmarea00000000000000000001";
const id = (p: string, n: number) => `${p}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const task = { id: "t1", title: "Renew passport", updatedAt: "2026-11-29T10:00:00.000Z" } as Task;

test("attentionItems lists only failed ops, oldest first, described in plain words", () => {
  const queue: Op[] = [
    newCaptureOp({ title: "still pending" }, id("00000000", 1), NOW),
    { ...newCaptureOp({ title: "bad capture" }, id("00000000", 2), NOW + 1), failed: true, error: "Validation failed", status: 400 },
    {
      ...newProcessOp({ itemId: "i1" }, "Call the bank", { target: "project", areaId: AREA }, id("11111111", 1), NOW + 2),
      failed: true,
      error: "Already processed into a task",
      status: 409,
    },
    {
      ...newTaskPatchOp(task, { priority: "high" }, id("22222222", 1), NOW + 3),
      failed: true,
      error: "This task was changed elsewhere",
      status: 409,
    },
  ];
  assert.deepEqual(attentionItems(queue), [
    { id: id("00000000", 2), kind: "capture", title: "bad capture", action: "Capture", error: "Validation failed", conflict: false },
    {
      id: id("11111111", 1),
      kind: "process",
      title: "Call the bank",
      action: "Turn into a project",
      error: "Already processed into a task",
      conflict: false,
    },
    {
      id: id("22222222", 1),
      kind: "taskPatch",
      title: "Renew passport",
      action: "Task edit",
      error: "This task was changed elsewhere",
      conflict: true,
    },
  ]);
});

test("process actions read naturally for every target", () => {
  const action = (input: Parameters<typeof newProcessOp>[2]) =>
    attentionItems([{ ...newProcessOp({ itemId: "i" }, "x", input, id("11111111", 9), NOW), failed: true }])[0]!.action;
  assert.equal(action({ target: "task", areaId: AREA }), "Turn into a task");
  assert.equal(action({ target: "resource", areaId: AREA }), "Save as a resource");
  assert.equal(action({ target: "discard" }), "Discard");
});

test("nothing needs attention when nothing failed", () => {
  assert.deepEqual(attentionItems([newCaptureOp({ title: "ok" }, id("00000000", 1), NOW)]), []);
  assert.deepEqual(attentionItems([]), []);
});

test("a failure without a server message still says something", () => {
  const [item] = attentionItems([{ ...newCaptureOp({ title: "x" }, id("00000000", 1), NOW), failed: true }]);
  assert.equal(item!.error, "The server rejected it");
});
