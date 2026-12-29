import { test } from "node:test";
import assert from "node:assert/strict";
import { movedTo } from "./reschedule";

const at = (day: number, hour: number) => new Date(2026, 11, day, hour);
const due = (day: string) => `2026-12-${day}T12:00:00.000Z`;

test("a reminder the day before moves with the due day", () => {
  const patch = movedTo({ dueDate: due("08"), remindAt: at(7, 9).toISOString() }, "2026-12-15");
  assert.equal(patch.dueDate.toISOString(), due("15"));
  assert.deepEqual(patch.remindAt, at(14, 9));
});

test("a task without a reminder doesn't gain one", () => {
  assert.deepEqual(Object.keys(movedTo({ dueDate: due("08"), remindAt: null }, "2026-12-15")), ["dueDate"]);
});

test("giving a due day to a task that had none leaves its reminder alone", () => {
  assert.deepEqual(Object.keys(movedTo({ dueDate: null, remindAt: at(7, 9).toISOString() }, "2026-12-15")), ["dueDate"]);
});
