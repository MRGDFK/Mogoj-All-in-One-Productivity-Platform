import { describe, it, test } from "node:test";
import assert from "node:assert/strict";
import { inboxReminders, planReminders, readNotificationPrefs, reminderAt, reminderPreset, reminderState, moveReminder, withNotificationPrefs, type ReminderTask } from "./reminders";

// Times are local (the device schedules in its own timezone); due dates are noon-UTC calendar days.
const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);
const due = (s: string) => `${s}T12:00:00.000Z`;
const on = readNotificationPrefs({ notifications: { enabled: true } });

const tasks: ReminderTask[] = [
  { id: "a", title: "Pay rent", dueDate: due("2026-12-01"), status: "todo" },
  { id: "b", title: "Call bank", dueDate: due("2026-12-01"), status: "in_progress" },
  { id: "c", title: "Old thing", dueDate: due("2026-11-28"), status: "todo" },
  { id: "d", title: "Finished", dueDate: due("2026-12-01"), status: "done" },
  { id: "e", title: "No date", dueDate: null, status: "todo" },
];

test("prefs default to off with 08:00 digest and 09:00 due reminders; bad values fall back", () => {
  assert.deepEqual(readNotificationPrefs({}), {
    enabled: false,
    digest: true,
    digestTime: "08:00",
    dueReminders: true,
    reminderTime: "09:00",
  });
  assert.equal(readNotificationPrefs({ notifications: { enabled: true, digestTime: "25:99" } }).digestTime, "08:00");
  assert.equal(readNotificationPrefs(null).enabled, false);
});

test("saving notification prefs keeps every other preference", () => {
  const next = withNotificationPrefs({ quickCaptureShortcut: "mod+j", notifications: { enabled: false } }, { ...on, digestTime: "07:30" });
  assert.equal(next.quickCaptureShortcut, "mod+j");
  assert.deepEqual(next.notifications, { ...on, digestTime: "07:30" });
});

test("turned off → nothing is scheduled", () => {
  assert.deepEqual(planReminders(tasks, readNotificationPrefs({}), local(2026, 11, 30, 10)), []);
});

test("one due-day reminder per open dated task, at the reminder time on its due day", () => {
  const plan = planReminders(tasks, { ...on, digest: false }, local(2026, 11, 30, 10));
  assert.deepEqual(
    plan.map((r) => [r.id, r.at.getTime(), r.taskId]),
    [
      ["due:a:2026-12-01", local(2026, 12, 1, 9).getTime(), "a"],
      ["due:b:2026-12-01", local(2026, 12, 1, 9).getTime(), "b"],
    ],
  );
  assert.equal(plan[0]!.title, "Pay rent");
  assert.equal(plan[0]!.body, "Due today");
});

test("reminders already in the past are skipped", () => {
  const plan = planReminders(tasks, { ...on, digest: false }, local(2026, 12, 1, 9, 30));
  assert.deepEqual(plan, []);
});

test("daily digest counts that day's due tasks and the overdue ones; empty days are skipped", () => {
  const plan = planReminders(tasks, { ...on, dueReminders: false }, local(2026, 11, 30, 10), 3);
  // Nov 30 08:00 already passed; Dec 1: 2 due + 1 overdue (c); Dec 2: a and b would be overdue too (3)
  assert.deepEqual(
    plan.map((r) => [r.id, r.at.getTime(), r.body]),
    [
      ["digest:2026-12-01", local(2026, 12, 1, 8).getTime(), "2 due today · 1 overdue"],
      ["digest:2026-12-02", local(2026, 12, 2, 8).getTime(), "3 overdue"],
    ],
  );
  assert.equal(plan[0]!.taskId, undefined);
});

test("nothing open and dated → no digest", () => {
  assert.deepEqual(planReminders([tasks[3]!, tasks[4]!], on, local(2026, 11, 30, 6)), []);
});

test("results are sorted by time and capped", () => {
  const many: ReminderTask[] = Array.from({ length: 100 }, (_, i) => ({
    id: `t${i}`,
    title: `T${i}`,
    dueDate: due(`2026-12-0${(i % 7) + 1}`),
    status: "todo",
  }));
  const plan = planReminders(many, on, local(2026, 11, 30, 6), 7, 60);
  assert.equal(plan.length, 60);
  for (let i = 1; i < plan.length; i++) assert.ok(plan[i - 1]!.at <= plan[i]!.at);
});

test("a task's own reminder fires at its exact time, even with the Reminders switch off", () => {
  const at = local(2026, 12, 3, 14, 25);
  const list: ReminderTask[] = [
    { id: "r", title: "Dentist", dueDate: due("2026-12-03"), status: "todo", remindAt: at.toISOString() },
    { id: "x", title: "Done one", dueDate: null, status: "done", remindAt: at.toISOString() },
    { id: "p", title: "Past", dueDate: null, status: "todo", remindAt: local(2026, 11, 29, 9).toISOString() },
  ];
  const plan = planReminders(list, readNotificationPrefs({}), local(2026, 11, 30, 10));
  assert.deepEqual(
    plan.map((r) => [r.id, r.kind, r.at.getTime(), r.taskId, r.title]),
    [[`at:r:${at.toISOString()}`, "at", at.getTime(), "r", "Dentist"]],
  );
});

test("a task with its own reminder gets no extra due-day reminder; reminders past the 7-day window still count", () => {
  const far = local(2026, 12, 20, 7, 5);
  const list: ReminderTask[] = [
    { id: "r", title: "Dentist", dueDate: due("2026-12-01"), status: "todo", remindAt: local(2026, 12, 1, 14).toISOString() },
    { id: "f", title: "Far away", dueDate: null, status: "todo", remindAt: far.toISOString() },
  ];
  const plan = planReminders(list, { ...on, digest: false }, local(2026, 11, 30, 10));
  assert.deepEqual(
    plan.map((r) => r.id),
    [`at:r:${local(2026, 12, 1, 14).toISOString()}`, `at:f:${far.toISOString()}`],
  );
});

// --- Rang reminders and the date picker's reminder presets ---

test("reminderState: upcoming before the time, rang after it, nothing when done or unset", () => {
  const now = local(2026, 12, 4, 14, 30);
  assert.equal(reminderState({ remindAt: local(2026, 12, 4, 15).toISOString(), status: "todo" }, now), "upcoming");
  assert.equal(reminderState({ remindAt: local(2026, 12, 4, 14, 25).toISOString(), status: "todo" }, now), "rang");
  assert.equal(reminderState({ remindAt: now.toISOString(), status: "in_progress" }, now), "rang");
  assert.equal(reminderState({ remindAt: local(2026, 12, 4, 14, 25).toISOString(), status: "done" }, now), null);
  assert.equal(reminderState({ remindAt: null, status: "todo" }, now), null);
  assert.equal(reminderState({ status: "todo" }, now), null);
});

test("reminderAt: on the day or a day early, at a local time on the due day", () => {
  assert.equal(reminderAt("2026-12-08", "onDay", "09:00").getTime(), local(2026, 12, 8, 9).getTime());
  assert.equal(reminderAt("2026-12-08", "dayBefore", "09:00").getTime(), local(2026, 12, 7, 9).getTime());
  assert.equal(reminderAt("2027-01-01", "dayBefore", "18:30").getTime(), local(2026, 12, 31, 18, 30).getTime());
});

test("reminderPreset recognises the presets and calls anything else custom", () => {
  const at = (d: Date) => d.toISOString();
  assert.equal(reminderPreset("2026-12-08", null, "09:00"), "none");
  assert.equal(reminderPreset("2026-12-08", at(local(2026, 12, 8, 9)), "09:00"), "onDay");
  assert.equal(reminderPreset("2026-12-08", at(local(2026, 12, 7, 9)), "09:00"), "dayBefore");
  assert.equal(reminderPreset("2026-12-08", at(local(2026, 12, 8, 14, 25)), "09:00"), "custom");
  assert.equal(reminderPreset(null, at(local(2026, 12, 8, 9)), "09:00"), "custom");
});

test("moveReminder keeps the reminder's offset from the due day when the day moves", () => {
  const r = local(2026, 12, 7, 9).toISOString(); // a day before Dec 8
  assert.equal(moveReminder("2026-12-08", "2026-12-15", r), local(2026, 12, 14, 9).toISOString());
  assert.equal(moveReminder("2026-12-08", "2026-12-01", r), local(2026, 11, 30, 9).toISOString());
  // across a month and year boundary
  assert.equal(moveReminder("2026-12-08", "2027-01-05", r), local(2027, 1, 4, 9).toISOString());
  // nothing to shift from or to: unchanged
  assert.equal(moveReminder(null, "2026-12-15", r), r);
  assert.equal(moveReminder("2026-12-08", null, r), r);
  assert.equal(moveReminder("2026-12-08", "2026-12-15", null), null);
});

describe("inboxReminders", () => {
  const prefs = readNotificationPrefs({ notifications: { enabled: true } });
  const now = new Date(2026, 11, 29, 10, 0);
  const item = { id: "i1", title: "Call Rafi", status: "captured", remindAt: new Date(2026, 11, 29, 14, 0).toISOString() };

  it("plans only the exact reminder: no digest or due-day entry", () => {
    const plan = planReminders(inboxReminders([item]), prefs, now);
    assert.deepEqual(plan.map((r) => [r.kind, r.title]), [["at", "Call Rafi"]]);
  });
  it("skips processed items (the task owns the reminder) and items without one", () => {
    assert.deepEqual(inboxReminders([{ ...item, status: "processed" }, { ...item, remindAt: null }]), []);
    // An API that doesn't have the field yet
    assert.deepEqual(inboxReminders([{ id: "i2", title: "x", status: "captured" }]), []);
  });
});
