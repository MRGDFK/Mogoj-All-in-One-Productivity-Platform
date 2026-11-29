import { test } from "node:test";
import assert from "node:assert/strict";
import { taskQuerySchema } from "@mogoj/shared";

test("taskQuerySchema parses updatedSince as an ISO datetime", () => {
  const r = taskQuerySchema.safeParse({ updatedSince: "2026-11-29T10:00:00.000Z" });
  assert.equal(r.success, true);
  assert.ok(r.success && r.data.updatedSince instanceof Date);
  assert.equal(r.success && r.data.updatedSince?.toISOString(), "2026-11-29T10:00:00.000Z");
  assert.equal(taskQuerySchema.safeParse({ updatedSince: "2026-11-29T15:30:00+05:30" }).success, true);
});

test("taskQuerySchema leaves updatedSince undefined when absent", () => {
  const r = taskQuerySchema.safeParse({});
  assert.equal(r.success && r.data.updatedSince, undefined);
});

test("taskQuerySchema rejects a non-ISO updatedSince", () => {
  for (const v of ["yesterday", "2026-11-29", "1764410400000", ""]) {
    assert.equal(taskQuerySchema.safeParse({ updatedSince: v }).success, false, v);
  }
});
