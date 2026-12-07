import { test } from "node:test";
import assert from "node:assert/strict";
import { docToText, getJournalDay, greetingFor, shiftDay, textToDoc } from "./myDay";

test("the journal day rolls over at 4 AM local time", () => {
  assert.equal(getJournalDay(new Date(2026, 11, 5, 3, 59)), "2026-12-04");
  assert.equal(getJournalDay(new Date(2026, 11, 5, 4, 0)), "2026-12-05");
});

test("shiftDay moves whole days across month ends", () => {
  assert.equal(shiftDay("2026-12-30", 7), "2027-01-06");
});

test("greeting follows the hour", () => {
  assert.equal(greetingFor(8), "Good morning");
  assert.equal(greetingFor(13), "Good afternoon");
  assert.equal(greetingFor(18), "Good evening");
  assert.equal(greetingFor(2), "Good night");
});

test("text round-trips through a plain document, one paragraph per line", () => {
  const doc = textToDoc("one\n\ntwo");
  assert.equal(docToText(doc), "one\n\ntwo");
});

test("a document with formatting is not plain-editable", () => {
  const rich = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "hi", marks: [{ type: "bold" }] }] }] };
  assert.equal(docToText(rich as never), null);
  const list = { type: "doc", content: [{ type: "bulletList", content: [] }] };
  assert.equal(docToText(list as never), null);
});

test("no entry is editable as empty text", () => {
  assert.equal(docToText(null), "");
});
