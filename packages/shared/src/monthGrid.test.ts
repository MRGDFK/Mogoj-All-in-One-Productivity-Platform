import { test } from "node:test";
import assert from "node:assert/strict";
import { monthGrid, shiftMonth } from "./monthGrid";

test("monthGrid: December 2026 starts on Tuesday in a Sunday-first grid, padded to whole weeks", () => {
  const cells = monthGrid(2026, 11);
  assert.equal(cells.length % 7, 0);
  assert.deepEqual(cells.slice(0, 3).map((c) => c.inMonth), [false, false, true]);
  assert.deepEqual(cells[2], { key: "2026-12-01", day: 1, inMonth: true });
  assert.equal(cells.filter((c) => c.inMonth).length, 31);
  assert.equal(cells.find((c) => c.day === 31 && c.inMonth)!.key, "2026-12-31");
});

test("monthGrid: a month starting on Sunday has no leading padding", () => {
  assert.deepEqual(monthGrid(2026, 10)[0], { key: "2026-11-01", day: 1, inMonth: true });
});

test("shiftMonth wraps the year", () => {
  assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, month: 0 });
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, month: 11 });
});
