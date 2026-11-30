import { test } from "node:test";
import assert from "node:assert/strict";
import { homeStats } from "./home";

const TODAY = "2026-11-30";
type D = Parameters<typeof homeStats>[0];
const task = (dueDate: string | null, status = "todo") => ({ id: Math.random().toString(), dueDate, status }) as D["todayTasks"][number];
const data = (over: Partial<D> = {}): D =>
  ({
    todayTasks: [],
    inboxUnprocessedCount: 0,
    activeProjectCount: 0,
    weeklyThroughput: [{ weekStart: "2026-11-23", created: 0, completed: 3 }, { weekStart: "2026-11-30", created: 0, completed: 1 }],
    ...over,
  }) as D;

test("splits today's open tasks into due today and overdue by calendar day", () => {
  const s = homeStats(
    data({ todayTasks: [task("2026-11-30T12:00:00.000Z"), task("2026-11-28T12:00:00.000Z"), task("2026-11-29T12:00:00.000Z")] }),
    TODAY,
  );
  assert.equal(s.dueToday, 1);
  assert.equal(s.overdue, 2);
});

test("ticked-off tasks stop counting", () => {
  const s = homeStats(data({ todayTasks: [task("2026-11-30T12:00:00.000Z", "done")] }), TODAY);
  assert.equal(s.dueToday, 0);
});

test("done this week is the last throughput bucket, compared with the one before", () => {
  const s = homeStats(data(), TODAY);
  assert.equal(s.doneThisWeek, 1);
  assert.equal(s.weekNote, "-2 vs last week");
});

test("summary reads like the web header and skips zero parts", () => {
  assert.equal(homeStats(data({ inboxUnprocessedCount: 6, todayTasks: [task("2026-11-30T12:00:00.000Z")] }), TODAY).summary, "1 due today · 6 in inbox");
  assert.equal(homeStats(data(), TODAY).summary, "Nothing due today");
});

test("no throughput yet means zero and no comparison", () => {
  const s = homeStats(data({ weeklyThroughput: [] }), TODAY);
  assert.equal(s.doneThisWeek, 0);
  assert.equal(s.weekNote, "Same as last week");
});
