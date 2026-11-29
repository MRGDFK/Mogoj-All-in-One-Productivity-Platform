import { test } from "node:test";
import assert from "node:assert/strict";
import { updateTaskSchema } from "@mogoj/shared";

test("dueDate: null clears the date (it used to be dropped as 'no change')", () => {
  const r = updateTaskSchema.parse({ dueDate: null });
  assert.ok("dueDate" in r);
  assert.equal(r.dueDate, null);
});

test("dueDate: empty string still means no change", () => {
  assert.equal(updateTaskSchema.parse({ dueDate: "" }).dueDate, undefined);
  assert.equal(updateTaskSchema.parse({}).dueDate, undefined);
});

test("dueDate: an ISO string becomes a Date", () => {
  const r = updateTaskSchema.parse({ dueDate: "2026-12-01T12:00:00.000Z" });
  assert.ok(r.dueDate instanceof Date);
  assert.equal(r.dueDate.toISOString(), "2026-12-01T12:00:00.000Z");
});

test("startDate follows the same rules", () => {
  assert.equal(updateTaskSchema.parse({ startDate: null }).startDate, null);
  assert.equal(updateTaskSchema.parse({ startDate: "" }).startDate, undefined);
});

test("ifUpdatedAt is optional and parsed as an exact ISO datetime", () => {
  assert.equal(updateTaskSchema.parse({ title: "x" }).ifUpdatedAt, undefined);
  const r = updateTaskSchema.parse({ ifUpdatedAt: "2026-11-29T10:00:00.123Z" });
  assert.ok(r.ifUpdatedAt instanceof Date);
  assert.equal(r.ifUpdatedAt.toISOString(), "2026-11-29T10:00:00.123Z");
});

test("ifUpdatedAt rejects anything that isn't an ISO datetime", () => {
  for (const v of ["yesterday", "2026-11-29", "", 123]) {
    assert.equal(updateTaskSchema.safeParse({ ifUpdatedAt: v }).success, false, String(v));
  }
});
