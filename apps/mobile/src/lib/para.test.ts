import { test } from "node:test";
import assert from "node:assert/strict";
import { areaContents, docParagraphs } from "./para";

const A = "cmarea001";
type P = Parameters<typeof areaContents>[1][number];
type T = Parameters<typeof areaContents>[2][number];
const project = (id: string, areaId: string, status = "active") => ({ id, areaId, status }) as unknown as P;
const task = (id: string, over: Partial<{ areaId: string | null; projectId: string | null; status: string }>) =>
  ({ id, areaId: null, projectId: null, status: "todo", ...over }) as unknown as T;

test("an area shows its own projects, archived ones left out", () => {
  const r = areaContents(A, [project("p1", A), project("p2", "other"), project("p3", A, "archived")], []);
  assert.deepEqual(r.projects.map((p) => p.id), ["p1"]);
});

test("an area's task list is its open direct tasks (project tasks show under the project)", () => {
  const r = areaContents(
    A,
    [],
    [
      task("direct", { areaId: A }),
      task("inProject", { areaId: A, projectId: "p1" }),
      task("done", { areaId: A, status: "done" }),
      task("elsewhere", { areaId: "other" }),
      task("quick", {}),
    ],
  );
  assert.deepEqual(r.tasks.map((t) => t.id), ["direct"]);
});

test("a note becomes one paragraph per block, empty blocks dropped", () => {
  const doc = {
    type: "doc" as const,
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Hello " }, { type: "text", text: "world" }] },
      { type: "paragraph", content: [] },
      { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "One" }] }] }] },
    ],
  };
  assert.deepEqual(docParagraphs(doc), ["Hello world", "One"]);
});

test("no note content gives no paragraphs", () => {
  assert.deepEqual(docParagraphs(null), []);
});
