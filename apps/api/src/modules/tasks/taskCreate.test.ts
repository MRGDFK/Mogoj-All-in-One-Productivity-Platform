import { test } from "node:test";
import assert from "node:assert/strict";
import { createTaskSchema } from "@mogoj/shared";

test("a quick task needs no area or project", () => {
  const r = createTaskSchema.safeParse({ title: "Buy milk" });
  assert.ok(r.success, JSON.stringify(!r.success && r.error.issues));
  assert.equal(r.data.projectId, undefined);
  assert.equal(r.data.areaId, undefined);
});

test("area and project are still accepted when chosen", () => {
  const areaId = "cmarea00000000000000000001";
  assert.equal(createTaskSchema.parse({ title: "Pay rent", areaId }).areaId, areaId);
});

test("a title is still required", () => {
  assert.equal(createTaskSchema.safeParse({ title: "" }).success, false);
});
