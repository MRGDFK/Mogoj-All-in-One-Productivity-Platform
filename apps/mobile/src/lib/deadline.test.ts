import { test } from "node:test";
import assert from "node:assert/strict";
import { dayKey, deadlineLabel, dueDateForDay, localDayKey } from "./deadline";

// Same rules as apps/web/lib/calendarGrid.ts + deadline.ts: due dates are calendar
// days stored as noon UTC, read by UTC day; "today" is the viewer's local day.

test("dueDateForDay stores the day at noon UTC", () => {
  assert.equal(dueDateForDay("2026-12-24"), "2026-12-24T12:00:00.000Z");
});

test("dayKey reads the UTC calendar day", () => {
  assert.equal(dayKey("2026-12-24T12:00:00.000Z"), "2026-12-24");
  assert.equal(dayKey("2026-12-24T23:30:00.000Z"), "2026-12-24");
});

test("localDayKey uses the device's local calendar", () => {
  assert.equal(localDayKey(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});

test("deadlineLabel: none without a date", () => {
  assert.equal(deadlineLabel(null, new Date(2026, 10, 29, 9)), null);
});

test("deadlineLabel matches the web labels", () => {
  const now = new Date(2026, 10, 29, 9); // local Nov 29
  const at = (key: string) => deadlineLabel(dueDateForDay(key), now);
  assert.deepEqual(at("2026-11-29"), { label: "Today", tone: "today" });
  assert.deepEqual(at("2026-11-30"), { label: "Tomorrow", tone: "soon" });
  assert.deepEqual(at("2026-12-04"), { label: "In 5d", tone: "soon" });
  assert.deepEqual(at("2026-11-28"), { label: "Yesterday", tone: "overdue" });
  assert.deepEqual(at("2026-11-20"), { label: "9d overdue", tone: "overdue" });
});

test("deadlineLabel compares against the local day late at night too", () => {
  const lateNight = new Date(2026, 10, 29, 23, 50);
  assert.equal(deadlineLabel(dueDateForDay("2026-11-29"), lateNight)?.label, "Today");
});
