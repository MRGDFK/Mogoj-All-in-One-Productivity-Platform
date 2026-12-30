import { test } from "node:test";
import assert from "node:assert/strict";
import { dayKey, deadlineLabel, dueDateForDay, localDayKey, rangLabel, reminderLabel } from "./deadline";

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
  assert.deepEqual(at("2026-12-04"), { label: "In 5 days", tone: "soon" });
  assert.deepEqual(at("2026-11-28"), { label: "Yesterday", tone: "overdue" });
  assert.deepEqual(at("2026-11-20"), { label: "9 days late", tone: "overdue" });
});

test("deadlineLabel compares against the local day late at night too", () => {
  const lateNight = new Date(2026, 10, 29, 23, 50);
  assert.equal(deadlineLabel(dueDateForDay("2026-11-29"), lateNight)?.label, "Today");
});

test("reminderLabel: time today, Tomorrow, weekday this week, date later; past → null", () => {
  const now = new Date(2026, 11, 1, 10, 0); // Tue 1 Dec, 10:00 local
  const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
  assert.equal(reminderLabel(at(1, 14, 25).toISOString(), now), time(at(1, 14, 25)));
  assert.equal(reminderLabel(at(2, 9).toISOString(), now), `Tomorrow ${time(at(2, 9))}`);
  assert.equal(reminderLabel(at(4, 9).toISOString(), now), `${at(4, 9).toLocaleDateString(undefined, { weekday: "short" })} ${time(at(4, 9))}`);
  assert.equal(reminderLabel(at(20, 9).toISOString(), now), at(20, 9).toLocaleDateString(undefined, { day: "numeric", month: "short" }));
  assert.equal(reminderLabel(at(1, 9).toISOString(), now), null);
  assert.equal(reminderLabel(null, now), null);
});

test("rangLabel: when a reminder that already fired rang, for the row chip", () => {
  const now = new Date(2026, 11, 4, 14, 30);
  const t = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const at = (...a: [number, number, number, number, number]) => new Date(...a).toISOString();
  assert.equal(rangLabel(at(2026, 11, 4, 14, 25), now), `Rang ${t(new Date(2026, 11, 4, 14, 25))}`);
  assert.equal(rangLabel(at(2026, 11, 3, 9, 0), now), `Rang yesterday ${t(new Date(2026, 11, 3, 9, 0))}`);
  assert.equal(rangLabel(at(2026, 10, 28, 9, 0), now), `Rang ${new Date(2026, 10, 28).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`);
  assert.equal(rangLabel(at(2026, 11, 4, 15, 0), now), null);
  assert.equal(rangLabel(null, now), null);
});
