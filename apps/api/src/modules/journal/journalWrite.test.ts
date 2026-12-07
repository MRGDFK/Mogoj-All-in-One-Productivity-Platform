import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { decideJournalWrite } from "./journalWrite.js";

const doc = (text: string) => ({ type: "doc" as const, content: [{ type: "paragraph", content: text ? [{ type: "text", text }] : [] }] });

describe("decideJournalWrite", () => {
  it("skips an empty first save so an untouched day makes no row", () => {
    assert.deepEqual(decideJournalWrite(false, { content: doc("") }), { action: "skip" });
    assert.deepEqual(decideJournalWrite(false, {}), { action: "skip" });
    assert.deepEqual(decideJournalWrite(false, { highlight: "   " }), { action: "skip" });
    assert.deepEqual(decideJournalWrite(false, { highlight: null }), { action: "skip" });
  });

  it("writes the first save that has real text, with derived plain text", () => {
    assert.deepEqual(decideJournalWrite(false, { content: doc("Good day") }), { action: "write", plainText: "Good day" });
  });

  it("creates a row from a highlight alone", () => {
    assert.deepEqual(decideJournalWrite(false, { highlight: "Shipped it" }), { action: "write" });
  });

  it("keeps an existing row when its text is cleared", () => {
    assert.deepEqual(decideJournalWrite(true, { content: doc("") }), { action: "write", plainText: "" });
  });

  it("leaves plain text alone when content is not part of the update", () => {
    assert.deepEqual(decideJournalWrite(true, { highlight: "x" }), { action: "write" });
  });
});
