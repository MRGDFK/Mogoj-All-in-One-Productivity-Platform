import { test } from "node:test";
import assert from "node:assert/strict";
import { createInboxItemSchema } from "@mogoj/shared";
import { decideProcess, isUniqueViolation, processedTarget } from "./idempotency.js";

const captured = {
  status: "captured" as const,
  promotedToTaskId: null,
  promotedToProjectId: null,
  promotedToResourceId: null,
};
const processed = { ...captured, status: "processed" as const };
const asTask = { ...processed, promotedToTaskId: "t1" };
const asProject = { ...processed, promotedToProjectId: "p1" };
const asResource = { ...processed, promotedToResourceId: "r1" };

test("processedTarget reads the target from the promotedTo* link", () => {
  assert.equal(processedTarget(captured), null);
  assert.equal(processedTarget(asTask), "task");
  assert.equal(processedTarget(asProject), "project");
  assert.equal(processedTarget(asResource), "resource");
  // Discarded, or the promoted record was later deleted (onDelete: SetNull)
  assert.equal(processedTarget(processed), "discard");
});

test("decideProcess proceeds for a captured item", () => {
  for (const t of ["task", "project", "resource", "discard"] as const) {
    assert.equal(decideProcess(captured, t), "proceed");
  }
});

test("decideProcess returns the existing item when retried with the same target", () => {
  assert.equal(decideProcess(asTask, "task"), "return-existing");
  assert.equal(decideProcess(asProject, "project"), "return-existing");
  assert.equal(decideProcess(asResource, "resource"), "return-existing");
  assert.equal(decideProcess(processed, "discard"), "return-existing");
});

test("decideProcess conflicts when retried with a different target", () => {
  assert.equal(decideProcess(asTask, "project"), "conflict");
  assert.equal(decideProcess(asProject, "resource"), "conflict");
  assert.equal(decideProcess(asResource, "task"), "conflict");
  assert.equal(decideProcess(asTask, "discard"), "conflict");
  assert.equal(decideProcess(processed, "task"), "conflict");
});

test("isUniqueViolation detects Prisma P2002 only", () => {
  assert.equal(isUniqueViolation({ code: "P2002" }), true);
  assert.equal(isUniqueViolation({ code: "P2025" }), false);
  assert.equal(isUniqueViolation(new Error("boom")), false);
  assert.equal(isUniqueViolation(null), false);
  assert.equal(isUniqueViolation(undefined), false);
});

test("createInboxItemSchema accepts an optional UUID clientId", () => {
  const ok = createInboxItemSchema.safeParse({
    title: "x",
    clientId: "3f2b8c1e-9a4d-4c6b-8e2f-1a2b3c4d5e6f",
  });
  assert.equal(ok.success, true);
  assert.equal(ok.success && ok.data.clientId, "3f2b8c1e-9a4d-4c6b-8e2f-1a2b3c4d5e6f");
  assert.equal(createInboxItemSchema.safeParse({ title: "x" }).success, true);
  assert.equal(createInboxItemSchema.safeParse({ title: "x", clientId: "not-a-uuid" }).success, false);
  assert.equal(createInboxItemSchema.safeParse({ title: "x", clientId: "" }).success, false);
});
