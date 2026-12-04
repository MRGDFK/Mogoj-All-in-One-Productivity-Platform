// Run: pnpm --filter @mogoj/api exec tsx --test "<abs path to this file>"
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { areaLoad, loadLevel } from "./areaLoad";

const TODAY = "2026-12-04";
const due = (key: string) => `${key}T12:00:00.000Z`;
const area = (id: string) => ({ id, name: id.toUpperCase(), color: null, icon: null });
let n = 0;
const task = (over: Partial<{ status: string; dueDate: string | null; areaId: string | null; projectId: string | null; parentTaskId: string | null }>) => ({
  id: `t${n++}`,
  status: "todo",
  dueDate: null,
  areaId: null,
  projectId: null,
  parentTaskId: null,
  ...over,
});

describe("loadLevel", () => {
  it("is busy with 2+ overdue or 5+ due in the next 7 days", () => {
    assert.equal(loadLevel({ open: 3, overdue: 2, dueNext7: 0 }), "busy");
    assert.equal(loadLevel({ open: 5, overdue: 0, dueNext7: 5 }), "busy");
  });
  it("is light with nothing open, or nothing overdue and nothing due soon", () => {
    assert.equal(loadLevel({ open: 0, overdue: 0, dueNext7: 0 }), "light");
    assert.equal(loadLevel({ open: 9, overdue: 0, dueNext7: 0 }), "light");
  });
  it("is steady otherwise", () => {
    assert.equal(loadLevel({ open: 2, overdue: 1, dueNext7: 0 }), "steady");
    assert.equal(loadLevel({ open: 4, overdue: 0, dueNext7: 4 }), "steady");
  });
});

describe("areaLoad", () => {
  const areas = [area("light"), area("steady"), area("busy")];
  const projects = [
    { id: "p1", areaId: "busy", status: "active" },
    { id: "p2", areaId: "steady", status: "archived" },
  ];
  const tasks = [
    // busy: two overdue via a project, plus one direct due today
    task({ projectId: "p1", areaId: "busy", dueDate: due("2026-12-01") }),
    task({ projectId: "p1", dueDate: due("2026-12-03") }),
    task({ areaId: "busy", dueDate: due("2026-12-04") }),
    // steady: one overdue, one due on day 7
    task({ areaId: "steady", dueDate: due("2026-12-02") }),
    task({ areaId: "steady", dueDate: due("2026-12-11") }),
    // ignored: due day 8, done, subtask, archived project
    task({ areaId: "steady", dueDate: due("2026-12-12") }),
    task({ areaId: "steady", status: "done", dueDate: due("2026-12-01") }),
    task({ areaId: "steady", parentTaskId: "x", dueDate: due("2026-12-01") }),
    task({ projectId: "p2", dueDate: due("2026-12-01") }),
  ];
  const rows = areaLoad(areas, tasks, projects, TODAY);

  it("sorts busy first, then steady, then light", () => {
    assert.deepEqual(rows.map((r) => r.area.id), ["busy", "steady", "light"]);
  });

  it("counts project tasks under the project's area, once", () => {
    const busy = rows[0]!;
    assert.deepEqual({ open: busy.open, overdue: busy.overdue, dueNext7: busy.dueNext7, level: busy.level }, { open: 3, overdue: 2, dueNext7: 1, level: "busy" });
  });

  it("skips done tasks, subtasks and archived projects; day 7 counts, day 8 does not", () => {
    const steady = rows[1]!;
    assert.deepEqual({ open: steady.open, overdue: steady.overdue, dueNext7: steady.dueNext7, level: steady.level }, { open: 3, overdue: 1, dueNext7: 1, level: "steady" });
  });

  it("gives an area with no tasks a light, all-zero row", () => {
    assert.deepEqual({ ...rows[2]!, area: undefined }, { area: undefined, open: 0, overdue: 0, dueNext7: 0, level: "light" });
  });

  it("keeps the original area order within a level", () => {
    const r = areaLoad([area("b"), area("a")], [], [], TODAY);
    assert.deepEqual(r.map((x) => x.area.id), ["b", "a"]);
  });
});
