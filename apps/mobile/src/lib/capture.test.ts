import { test } from "node:test";
import assert from "node:assert/strict";
import { captureInput, EMPTY_DRAFT, readDraft, typeText, type InboxItem } from "@mogoj/shared";
import { dateLabel, fillFromDictation, highlightParts, matchNames } from "./capture";
import { mergeInbox, newCaptureOp, unsyncedReminders } from "./outbox";

process.env.TZ = "Asia/Dhaka";
const CID = "00000000-0000-4000-8000-000000000001";
const NOW = new Date(2026, 11, 29, 14, 20);
const typed = (text: string, body = "") => captureInput(readDraft(typeText(EMPTY_DRAFT, text), NOW), "task", body)!;

// Dictation (web useDictation + append): fills the title first, then the description.
test("dictation fills an empty title first", () => {
  assert.deepEqual(fillFromDictation({ title: "", description: "" }, "call the bank"), { title: "call the bank", description: "" });
  assert.deepEqual(fillFromDictation({ title: "   ", description: "" }, "call the bank"), { title: "call the bank", description: "" });
});

test("once there's a title, dictation goes into the description, joined with a space", () => {
  assert.deepEqual(fillFromDictation({ title: "Call the bank", description: "" }, "about the card"), {
    title: "Call the bank",
    description: "about the card",
  });
  assert.deepEqual(fillFromDictation({ title: "Call the bank", description: "about the card  " }, "before Friday"), {
    title: "Call the bank",
    description: "about the card before Friday",
  });
});

test("blank dictation changes nothing", () => {
  const fields = { title: "x", description: "y" };
  assert.deepEqual(fillFromDictation(fields, "   "), fields);
});

test("typed details are queued as plain JSON, so they survive a restart in the offline outbox", () => {
  const op = newCaptureOp(typed("Call mum tomorrow at 2pm !high", "about the trip"), CID, 1);
  assert.deepEqual(op.input, {
    title: "Call mum",
    clientId: CID,
    type: "task",
    body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "about the trip" }] }] },
    priority: "high",
    dueDate: "2026-12-30T12:00:00.000Z",
    remindAt: "2026-12-30T08:00:00.000Z",
  });
  assert.deepEqual(JSON.parse(JSON.stringify(op.input)), op.input);
});

test("plain text is queued without any details", () => {
  assert.deepEqual(newCaptureOp(typed("Read 1984"), CID, 1).input, { title: "Read 1984", clientId: CID, type: "task" });
});

test("a time that has passed today keeps the date and sets no reminder", () => {
  const { input } = newCaptureOp(typed("Test reminder today at 2pm"), CID, 1);
  assert.deepEqual([input.title, input.dueDate, input.remindAt], ["Test reminder", "2026-12-29T12:00:00.000Z", undefined]);
});

test("inbox rows show captured details before and after syncing", () => {
  const op = newCaptureOp(typed("Call mum tomorrow at 2pm !high"), CID, 1);
  const details = { dueDate: "2026-12-30T12:00:00.000Z", remindAt: "2026-12-30T08:00:00.000Z", priority: "high" };
  const server = { id: "i1", title: "Call mum", type: "task", status: "captured", areaId: null, projectId: null, recurrence: null, ...details } as InboxItem;
  for (const [row] of [mergeInbox([], [op]), mergeInbox([server], [])]) {
    const { dueDate, remindAt, priority } = row!.details;
    assert.deepEqual({ dueDate, remindAt, priority }, details);
  }
});

test("reminders of unsynced captures are planned until the server returns the item", () => {
  const op = newCaptureOp(typed("Call mum tomorrow at 2pm"), CID, 1);
  const plain = newCaptureOp(typed("Buy milk"), "00000000-0000-4000-8000-000000000002", 1);
  assert.deepEqual(unsyncedReminders([], [op, plain]), [
    { id: CID, title: "Call mum", status: "captured", remindAt: "2026-12-30T08:00:00.000Z" },
  ]);
  assert.deepEqual(unsyncedReminders([{ id: "i1", clientId: CID } as InboxItem], [op]), []);
});

test("menu matches: anywhere in the name, names that start with it first, capped", () => {
  const items = ["Clients", "Client work", "New clients", "Home"].map((name) => ({ name }));
  assert.deepEqual(matchNames(items, "CL", 4).map((i) => i.name), ["Clients", "Client work", "New clients"]);
  assert.deepEqual(matchNames(items, "", 2).map((i) => i.name), ["Clients", "Client work"]);
  assert.deepEqual(matchNames(items, "zzz", 4), []);
});

const parts = (text: string) => highlightParts(text, readDraft(typeText(EMPTY_DRAFT, text), NOW).tokens).map((p) => [p.text, p.kind]);

test("highlights: a date and the time next to it are one highlight, and no text is lost", () => {
  assert.deepEqual(parts("Test today at 4pm"), [["Test ", undefined], ["today at 4pm", "date"]]);
  assert.deepEqual(parts("today call mum 4pm !high ok"), [
    ["today", "date"],
    [" call mum ", undefined],
    ["4pm", "date"],
    [" ", undefined],
    ["!high", "priority"],
    [" ok", undefined],
  ]);
  assert.deepEqual(parts("Read 1984"), [["Read 1984", undefined]]);
  assert.deepEqual(parts(""), []);
});

test("date label: today and tomorrow by name, the time when the reminder is that day", () => {
  const at = (day: string, remindAt: string | null = null, recurrence: { freq: "weekly"; interval: number; basis: "due" } | null = null) =>
    dateLabel({ dueDate: `${day}T12:00:00.000Z`, remindAt, recurrence }, NOW)?.replace("\u202f", " ");
  assert.equal(at("2026-12-29", "2026-12-29T10:00:00.000Z"), "Today, 4:00 PM");
  assert.equal(at("2026-12-30"), "Tomorrow");
  assert.equal(at("2027-01-03"), "Sun, Jan 3");
  assert.equal(at("2026-12-30", "2026-12-29T03:00:00.000Z"), "Tomorrow");
  assert.equal(at("2026-12-30", null, { freq: "weekly", interval: 1, basis: "due" }), "Tomorrow · Weekly");
  assert.equal(dateLabel({ dueDate: null, remindAt: "2026-12-30T08:00:00.000Z", recurrence: null }, NOW)?.replace("\u202f", " "), "Tomorrow, 2:00 PM");
  assert.equal(dateLabel(null, NOW), null);
});
