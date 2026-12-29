import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createInboxItemSchema, processInboxItemSchema } from "@mogoj/shared";
import { carryOver } from "./carryOver.js";

const due = new Date("2027-01-05T12:00:00.000Z");
const at = new Date("2027-01-05T08:00:00.000Z");
const weekly = { freq: "weekly", interval: 1, basis: "due" };
const plain = { areaId: null, projectId: null, priority: null, dueDate: null, remindAt: null, recurrence: null };
const full = { areaId: "a1", projectId: "p1", priority: "high" as const, dueDate: due, remindAt: at, recurrence: weekly };
const task = { target: "task" as const };

describe("carryOver: inbox item → task", () => {
  it("an item without captured values behaves as before", () => {
    assert.deepEqual(carryOver(plain, null, task), { ...plain, priority: undefined });
    assert.deepEqual(carryOver(plain, null, { ...task, projectId: "p9" }), { ...plain, priority: undefined, projectId: "p9" });
  });
  it("a request without values takes everything that was captured", () => {
    assert.deepEqual(carryOver(full, "a1", task), full);
  });
  it("a sent value wins and null clears", () => {
    const later = new Date("2027-02-01T12:00:00.000Z");
    const got = carryOver(full, "a1", { ...task, priority: "low", dueDate: later, remindAt: null, recurrence: null });
    assert.deepEqual(got, { ...full, priority: "low", dueDate: later, remindAt: null, recurrence: null });
    assert.deepEqual(carryOver(full, "a1", { ...task, projectId: null, areaId: null }), { ...full, projectId: null, areaId: null });
  });
  it("an area that doesn't hold the captured project drops the project", () => {
    assert.equal(carryOver(full, "a1", { ...task, areaId: "a2" }).projectId, null);
    assert.equal(carryOver(full, "a1", { ...task, areaId: "a1" }).projectId, "p1");
  });
  it("removing only the project keeps the captured area", () => {
    const got = carryOver(full, "a1", { ...task, projectId: null });
    assert.deepEqual([got.projectId, got.areaId], [null, "a1"]);
  });
});

describe("inbox schemas", () => {
  const cuid = "cmf0000000000000000000000";
  it("a capture without the new fields parses to exactly what it did before", () => {
    assert.deepEqual(createInboxItemSchema.parse({ title: "x" }), { title: "x", type: "task", attachments: [] });
  });
  it("accepts the captured values in the task format and rejects bad ones", () => {
    const got = createInboxItemSchema.parse({
      title: "x", areaId: cuid, projectId: cuid, priority: "high", dueDate: due.toISOString(), remindAt: at.toISOString(),
      recurrence: { freq: "weekly" },
    });
    assert.deepEqual([got.dueDate, got.remindAt, got.priority], [due, at, "high"]);
    for (const bad of [{ priority: "urgent" }, { dueDate: "soon" }, { areaId: "nope" }, { recurrence: { freq: "hourly" } }]) {
      assert.equal(createInboxItemSchema.safeParse({ title: "x", ...bad }).success, false);
    }
  });
  it("processing into a task tells 'not sent' from 'cleared'", () => {
    assert.deepEqual(processInboxItemSchema.parse({ target: "task" }), { target: "task" });
    const cleared = { target: "task", areaId: null, projectId: null, dueDate: null, remindAt: null, recurrence: null };
    assert.deepEqual(processInboxItemSchema.parse(cleared), cleared);
  });
});
