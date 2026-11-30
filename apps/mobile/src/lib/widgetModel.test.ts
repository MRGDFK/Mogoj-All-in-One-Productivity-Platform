import { test } from "node:test";
import assert from "node:assert/strict";
import { widgetModel } from "./widgetModel";

const TODAY = "2026-11-30";
type D = NonNullable<Parameters<typeof widgetModel>[0]>;
const task = (title: string, dueDate: string, over: Record<string, unknown> = {}) =>
  ({ id: title, title, dueDate, status: "todo", priority: "medium", ...over }) as unknown as D["todayTasks"][number];
const data = (over: Partial<D> = {}): D => ({ todayTasks: [], inboxUnprocessedCount: 0, ...over }) as D;

test("no data yet (signed out or never loaded) asks to open the app", () => {
  assert.deepEqual(widgetModel(null, TODAY), { state: "empty", headline: "Open Mogoj to sync", inbox: 0, tasks: [] });
});

test("lists open tasks due today or earlier, overdue first, at most four", () => {
  const m = widgetModel(
    data({
      todayTasks: [
        task("today", "2026-11-30T12:00:00.000Z"),
        task("late", "2026-11-28T12:00:00.000Z"),
        task("done", "2026-11-30T12:00:00.000Z", { status: "done" }),
        task("b", "2026-11-30T12:00:00.000Z"),
        task("c", "2026-11-30T12:00:00.000Z"),
        task("d", "2026-11-30T12:00:00.000Z"),
      ],
    }),
    TODAY,
  );
  assert.equal(m.state, "ready");
  assert.deepEqual(m.tasks.map((t) => t.title), ["late", "today", "b", "c"]);
  assert.equal(m.tasks[0]!.overdue, true);
  assert.equal(m.tasks[1]!.overdue, false);
});

test("headline counts what's open today and the inbox", () => {
  const m = widgetModel(data({ inboxUnprocessedCount: 3, todayTasks: [task("a", "2026-11-30T12:00:00.000Z")] }), TODAY);
  assert.equal(m.headline, "1 due today");
  assert.equal(m.inbox, 3);
  assert.equal(widgetModel(data(), TODAY).headline, "All clear today");
});
