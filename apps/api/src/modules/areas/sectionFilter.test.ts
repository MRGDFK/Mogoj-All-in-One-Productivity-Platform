import { test } from "node:test";
import assert from "node:assert/strict";
import { areaSectionWhere } from "./sectionFilter.js";

test("no section filter leaves the query unchanged", () => {
  assert.deepEqual(areaSectionWhere(undefined), {});
});

test("a section filter matches the area's section case-insensitively", () => {
  assert.deepEqual(areaSectionWhere("Work"), { area: { section: { equals: "Work", mode: "insensitive" } } });
});
