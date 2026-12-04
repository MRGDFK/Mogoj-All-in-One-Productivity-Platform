import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { countWords, docPlainText, isEmptyDoc, journalPreview } from "./journal";
import { journalDayParamSchema, upsertJournalSchema } from "./schemas/journal.schema";

const p = (...content: unknown[]) => ({ type: "paragraph", content });
const t = (text: string) => ({ type: "text", text });
const doc = (...content: unknown[]) => ({ type: "doc", content });

describe("docPlainText", () => {
  it("joins inline text and separates blocks with newlines", () => {
    const d = doc(
      { type: "heading", attrs: { level: 2 }, content: [t("Today")] },
      p(t("Went "), { type: "text", text: "running", marks: [{ type: "bold" }] }, t(".")),
      { type: "bulletList", content: [{ type: "listItem", content: [p(t("milk"))] }, { type: "listItem", content: [p(t("eggs"))] }] },
    );
    assert.equal(docPlainText(d), "Today\nWent running.\nmilk\neggs");
  });
  it("treats hard breaks as newlines", () => {
    assert.equal(docPlainText(doc(p(t("a"), { type: "hardBreak" }, t("b")))), "a\nb");
  });
  it("returns an empty string for null, non-docs and empty docs", () => {
    assert.equal(docPlainText(null), "");
    assert.equal(docPlainText("nope"), "");
    assert.equal(docPlainText(doc(p())), "");
  });
});

describe("countWords", () => {
  it("counts whitespace-separated words", () => {
    assert.equal(countWords("Today\nWent running.  Again"), 4);
  });
  it("is 0 for empty or whitespace-only text", () => {
    assert.equal(countWords(""), 0);
    assert.equal(countWords("  \n\t "), 0);
  });
});

describe("isEmptyDoc", () => {
  it("is true for missing docs and docs with only whitespace", () => {
    assert.equal(isEmptyDoc(undefined), true);
    assert.equal(isEmptyDoc(doc(p())), true);
    assert.equal(isEmptyDoc(doc(p(t("   ")))), true);
  });
  it("is false once there is real text", () => {
    assert.equal(isEmptyDoc(doc(p(t("hi")))), false);
  });
});

describe("journalPreview", () => {
  it("collapses whitespace", () => {
    assert.equal(journalPreview("a\n\n b"), "a b");
  });
  it("keeps short text as-is", () => {
    assert.equal(journalPreview("short day"), "short day");
  });
  it("cuts long text on a word boundary with an ellipsis", () => {
    const text = "word ".repeat(30).trim(); // 149 chars
    const out = journalPreview(text, 80);
    assert.ok(out.length <= 81, out);
    assert.ok(out.endsWith("…"));
    assert.ok(!out.slice(0, -1).endsWith(" "));
    assert.ok(out.slice(0, -1).split(" ").every((w) => w === "word"));
  });
});

describe("journal schemas", () => {
  it("accepts a real YYYY-MM-DD day", () => {
    assert.equal(journalDayParamSchema.safeParse({ day: "2026-12-04" }).success, true);
    assert.equal(journalDayParamSchema.safeParse({ day: "2028-02-29" }).success, true);
  });
  it("rejects malformed and impossible days", () => {
    for (const day of ["2026-1-5", "2026-02-30", "2027-02-29", "2026-13-01", "20261204", "2026-12-04T00:00", ""]) {
      assert.equal(journalDayParamSchema.safeParse({ day }).success, false, day);
    }
  });
  it("caps the highlight at 300 characters and trims it", () => {
    assert.equal(upsertJournalSchema.safeParse({ highlight: "x".repeat(301) }).success, false);
    const ok = upsertJournalSchema.parse({ highlight: "  best day  " });
    assert.equal(ok.highlight, "best day");
  });
  it("only accepts TipTap docs as content", () => {
    assert.equal(upsertJournalSchema.safeParse({ content: { type: "paragraph" } }).success, false);
    assert.equal(upsertJournalSchema.safeParse({ content: doc(p(t("hi"))) }).success, true);
  });
});
