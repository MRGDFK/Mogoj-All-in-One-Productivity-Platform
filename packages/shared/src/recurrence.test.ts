import { test } from "node:test";
import assert from "node:assert/strict";
import { nextInstance, recurrenceLabel, recurrenceSchema, repeatPresetKey, REPEAT_PRESETS, shiftReminder } from "./recurrence";

// Due dates are calendar days stored at noon UTC.
const day = (s: string) => new Date(`${s}T12:00:00.000Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const rule = (r: object) => recurrenceSchema.parse(r);

test("daily and every-N-days step from the due day", () => {
  assert.equal(iso(nextInstance(rule({ freq: "daily" }), day("2026-11-30"), day("2026-11-30")).dueDate), "2026-12-01");
  assert.equal(iso(nextInstance(rule({ freq: "daily", interval: 3 }), day("2026-11-30"), day("2026-11-30")).dueDate), "2026-12-03");
});

test("the next due date is always noon UTC", () => {
  const next = nextInstance(rule({ freq: "daily" }), day("2026-11-30"), new Date("2026-11-30T23:40:00Z")).dueDate;
  assert.equal(next.toISOString(), "2026-12-01T12:00:00.000Z");
});

test("a fixed schedule completed late skips to the first date after the completion day", () => {
  // Weekly on Monday 2026-11-23, done on Thursday 2026-12-03 → Monday 2026-12-07
  assert.equal(iso(nextInstance(rule({ freq: "weekly" }), day("2026-11-23"), day("2026-12-03")).dueDate), "2026-12-07");
});

test("completed early keeps the schedule (next step after the due day)", () => {
  assert.equal(iso(nextInstance(rule({ freq: "weekly" }), day("2026-12-07"), day("2026-12-01")).dueDate), "2026-12-14");
});

test("basis 'done' counts from the completion day", () => {
  assert.equal(
    iso(nextInstance(rule({ freq: "daily", interval: 3, basis: "done" }), day("2026-11-20"), day("2026-11-30")).dueDate),
    "2026-12-03",
  );
});

test("no due date counts from the completion day", () => {
  assert.equal(iso(nextInstance(rule({ freq: "weekly" }), null, day("2026-11-30")).dueDate), "2026-12-07");
});

test("weekly on weekdays picks the next listed day, wrapping to the next week", () => {
  const weekdays = rule({ freq: "weekly", weekdays: [1, 2, 3, 4, 5] });
  assert.equal(iso(nextInstance(weekdays, day("2026-12-03"), day("2026-12-03")).dueDate), "2026-12-04"); // Thu → Fri
  assert.equal(iso(nextInstance(weekdays, day("2026-12-04"), day("2026-12-04")).dueDate), "2026-12-07"); // Fri → Mon
});

test("every 2 weeks on Mon+Thu: Thu jumps two weeks ahead to Monday", () => {
  const r = rule({ freq: "weekly", interval: 2, weekdays: [1, 4] });
  assert.equal(iso(nextInstance(r, day("2026-11-30"), day("2026-11-30")).dueDate), "2026-12-03"); // Mon → Thu same week
  assert.equal(iso(nextInstance(r, day("2026-12-03"), day("2026-12-03")).dueDate), "2026-12-14"); // Thu → Mon in 2 weeks
});

test("monthly on the 31st clamps to short months and returns to the 31st", () => {
  const first = nextInstance(rule({ freq: "monthly" }), day("2027-01-31"), day("2027-01-31"));
  assert.equal(iso(first.dueDate), "2027-02-28");
  assert.equal(first.rule.monthDay, 31);
  const second = nextInstance(first.rule, first.dueDate, first.dueDate);
  assert.equal(iso(second.dueDate), "2027-03-31");
});

test("yearly on Feb 29 lands on Feb 28, then Feb 29 again in a leap year", () => {
  let r = nextInstance(rule({ freq: "yearly" }), day("2028-02-29"), day("2028-02-29"));
  assert.equal(iso(r.dueDate), "2029-02-28");
  for (const want of ["2030-02-28", "2031-02-28", "2032-02-29"]) {
    r = nextInstance(r.rule, r.dueDate, r.dueDate);
    assert.equal(iso(r.dueDate), want);
  }
});

test("rules are validated: interval ≥ 1, weekdays 0–6", () => {
  assert.equal(recurrenceSchema.safeParse({ freq: "daily", interval: 0 }).success, false);
  assert.equal(recurrenceSchema.safeParse({ freq: "weekly", weekdays: [7] }).success, false);
  assert.equal(recurrenceSchema.safeParse({ freq: "hourly" }).success, false);
});

test("labels read like a person would say them", () => {
  assert.equal(recurrenceLabel(rule({ freq: "daily" })), "Daily");
  assert.equal(recurrenceLabel(rule({ freq: "daily", interval: 3 })), "Every 3 days");
  assert.equal(recurrenceLabel(rule({ freq: "weekly", interval: 2 })), "Every 2 weeks");
  assert.equal(recurrenceLabel(rule({ freq: "weekly", weekdays: [1, 2, 3, 4, 5] })), "Weekdays");
  assert.equal(recurrenceLabel(rule({ freq: "weekly", weekdays: [3, 1] })), "Weekly on Mon, Wed");
  assert.equal(recurrenceLabel(rule({ freq: "monthly" })), "Monthly");
  assert.equal(recurrenceLabel(rule({ freq: "yearly" })), "Yearly");
  assert.equal(recurrenceLabel(rule({ freq: "weekly", basis: "done" })), "Weekly after done");
});

test("presets round-trip: each preset's rule maps back to its key; custom rules don't", () => {
  for (const p of REPEAT_PRESETS) assert.equal(repeatPresetKey(p.rule), p.key);
  assert.equal(repeatPresetKey(null), "none");
  assert.equal(repeatPresetKey(rule({ freq: "daily", interval: 4 })), "custom");
  // basis doesn't change the preset (it's a separate toggle)
  assert.equal(repeatPresetKey(rule({ freq: "weekly", basis: "done" })), "weekly");
});

test("the next copy's reminder keeps its offset from the due date", () => {
  const remind = new Date("2026-11-30T08:30:00.000Z");
  const next = shiftReminder(remind, new Date("2026-11-30T12:00:00.000Z"), new Date("2026-12-03T12:00:00.000Z"));
  assert.equal(next.toISOString(), "2026-12-03T08:30:00.000Z");
});

test("without a due date the reminder keeps its time of day on the next due day", () => {
  const remind = new Date("2026-11-28T17:45:00.000Z");
  const next = shiftReminder(remind, null, new Date("2026-12-01T12:00:00.000Z"));
  assert.equal(next.toISOString(), "2026-12-01T17:45:00.000Z");
});
