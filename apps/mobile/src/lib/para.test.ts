import { test } from "node:test";
import assert from "node:assert/strict";
import { areaContents, docParagraphs, searchRows } from "./para";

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

test("search results become rows: tasks first, then projects, areas, resources, each with where it opens", () => {
  const results = {
    tasks: [{ id: "t1", title: "Pay rent", status: "todo" }, { id: "t2", title: "Find receipt", status: "todo", parentTaskId: "t1" }],
    projects: [{ id: "p1", name: "Move house", status: "active" }, { id: "p2", name: "Old site", status: "archived" }],
    areas: [{ id: "a1", name: "Home", status: "active" }],
    resources: [{ id: "r1", title: "Lease PDF", type: "pdf" }],
  } as unknown as Parameters<typeof searchRows>[0];
  assert.deepEqual(
    searchRows(results).map((r) => [r.kind, r.title, r.href, r.note ?? null]),
    [
      ["task", "Pay rent", "/tasks/t1", null],
      ["task", "Find receipt", "/tasks/t1", null],
      ["project", "Move house", "/projects/p1", null],
      ["project", "Old site", "/archive", "Archived"],
      ["area", "Home", "/areas/a1", null],
      ["resource", "Lease PDF", "/resources/r1", null],
    ],
  );
});

test("done tasks are marked, and no results gives no rows", () => {
  const done = { tasks: [{ id: "t", title: "x", status: "done" }], projects: [], areas: [], resources: [] } as unknown as Parameters<typeof searchRows>[0];
  assert.equal(searchRows(done)[0]!.note, "Done");
  assert.deepEqual(searchRows({ tasks: [], projects: [], areas: [], resources: [] }), []);
});
