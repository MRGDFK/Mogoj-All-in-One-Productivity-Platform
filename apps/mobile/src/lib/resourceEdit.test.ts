import { test } from "node:test";
import assert from "node:assert/strict";
import type { Resource } from "@mogoj/shared";
import { buildResourcePatch, resourceDraft } from "./resourceEdit";

const AREA = "cmarea000000000000000000a";
const AREA2 = "cmarea000000000000000000b";
const PROJECT = "cmproj00000000000000000a1";

const base = {
  id: "cmres000000000000000000a1",
  title: "Recipes",
  type: "note",
  url: null,
  content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "pasta" }] }] },
  areas: [{ id: AREA, name: "Home" }],
  projects: [],
  tags: [{ id: "t1", name: "food", color: "#7c9cff" }],
} as unknown as Resource;

test("an untouched draft changes nothing", () => {
  assert.deepEqual(buildResourcePatch(base, resourceDraft(base)), { input: {} });
});

test("a blank title is refused", () => {
  assert.deepEqual(buildResourcePatch(base, { ...resourceDraft(base), title: "  " }), { error: "Give it a title" });
});

test("only the fields that changed are sent", () => {
  const d = { ...resourceDraft(base), title: " Dinner ", text: "pasta\nsalad" };
  const r = buildResourcePatch(base, d);
  assert.ok("input" in r);
  assert.deepEqual(Object.keys(r.input).sort(), ["content", "title"]);
  assert.equal(r.input.title, "Dinner");
});

test("a link must be https, and clearing it sends null", () => {
  assert.deepEqual(buildResourcePatch(base, { ...resourceDraft(base), url: "expo dot dev" }), { error: "Add a link (https://…)" });
  assert.deepEqual(buildResourcePatch(base, { ...resourceDraft(base), url: "https://expo.dev" }), { input: { url: "https://expo.dev" } });
  const withUrl = { ...base, url: "https://expo.dev" } as Resource;
  assert.deepEqual(buildResourcePatch(withUrl, { ...resourceDraft(withUrl), url: "" }), { input: { url: null } });
});

test("areas and projects can be emptied or changed; order doesn't matter", () => {
  assert.deepEqual(buildResourcePatch(base, { ...resourceDraft(base), areaIds: [] }), { input: { areaIds: [] } });
  assert.deepEqual(buildResourcePatch(base, { ...resourceDraft(base), areaIds: [AREA2, AREA], projectIds: [PROJECT] }), {
    input: { areaIds: [AREA2, AREA], projectIds: [PROJECT] },
  });
});

test("tags are sent as name and colour, only when they changed", () => {
  const d = { ...resourceDraft(base), tags: [...resourceDraft(base).tags, { name: "dinner", color: "#7c9cff" }] };
  assert.deepEqual(buildResourcePatch(base, d), { input: { tags: [{ name: "food", color: "#7c9cff" }, { name: "dinner", color: "#7c9cff" }] } });
});

test("text with formatting is never rewritten from the plain box", () => {
  const rich = { ...base, content: { type: "doc", content: [{ type: "bulletList", content: [] }] } } as unknown as Resource;
  const d = resourceDraft(rich);
  assert.equal(d.text, null);
  assert.deepEqual(buildResourcePatch(rich, { ...d, title: "Renamed" }), { input: { title: "Renamed" } });
});
