import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldBreathe, tagStyle } from "./pills";

// Mirrors apps/web/lib/priorityBreath.ts and apps/web/lib/tagColors.ts.

test("critical items breathe until they're finished", () => {
  assert.equal(shouldBreathe("critical"), true);
  assert.equal(shouldBreathe("critical", "todo"), true);
  assert.equal(shouldBreathe("critical", "in_progress"), true);
  assert.equal(shouldBreathe("critical", "active"), true);
  for (const done of ["done", "completed", "archived"]) assert.equal(shouldBreathe("critical", done), false, done);
});

test("other priorities never breathe", () => {
  for (const p of ["low", "medium", "high"]) assert.equal(shouldBreathe(p, "todo"), false, p);
});

test("tagStyle maps the web's tag colour names to the same colours", () => {
  assert.deepEqual(tagStyle("blue"), { bg: "rgba(59,130,246,0.1)", text: "#60a5fa", border: "rgba(59,130,246,0.2)" });
  assert.deepEqual(tagStyle("emerald"), { bg: "rgba(16,185,129,0.1)", text: "#34d399", border: "rgba(16,185,129,0.2)" });
  assert.deepEqual(tagStyle("amber"), { bg: "rgba(245,158,11,0.1)", text: "#fbbf24", border: "rgba(245,158,11,0.2)" });
  assert.deepEqual(tagStyle("rose"), { bg: "rgba(244,63,94,0.1)", text: "#fb7185", border: "rgba(244,63,94,0.2)" });
});

test("gray and unknown colours fall back to the muted style", () => {
  const gray = { bg: "rgba(255,255,255,0.05)", text: "#8b8f99", border: "rgba(255,255,255,0.08)" };
  assert.deepEqual(tagStyle("gray"), gray);
  assert.deepEqual(tagStyle("bg-purple-500 text-white"), gray);
  assert.deepEqual(tagStyle(""), gray);
});
