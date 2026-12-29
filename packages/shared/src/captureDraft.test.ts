import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { captureInput, clearKinds, dismissToken, EMPTY_DRAFT, menuAt, pick, readDraft, setDate, typeText, type CaptureDraft } from "./captureDraft";

process.env.TZ = "Asia/Dhaka";
const NOW = new Date(2026, 11, 29, 10, 0); // Tue 29 Dec 2026, 10:00
const type = (text: string, from: CaptureDraft = EMPTY_DRAFT) => typeText(from, text);
const read = (d: CaptureDraft) => readDraft(d, NOW);
const mogoj = { kind: "project" as const, id: "p1", name: "Mogoj App", areaId: "a1" };
const personal = { kind: "area" as const, id: "a1", name: "Personal" };
const work = { kind: "area" as const, id: "a2", name: "Work" };
/** Types `text`, then picks from the menu open at its end. */
const typeAndPick = (d: CaptureDraft, text: string, choice: Parameters<typeof pick>[2]) => {
  const next = type(d.text + text, d);
  return pick(next, menuAt(next, next.text.length, NOW)!, choice);
};

describe("capture draft: picking from the menu", () => {
  it("replaces the typed filter with the name and puts the caret after it", () => {
    const { draft, caret } = typeAndPick(EMPTY_DRAFT, "Ship it @mo", mogoj);
    assert.equal(draft.text, "Ship it @Mogoj App ");
    assert.equal(caret, draft.text.length);
    const r = read(draft);
    assert.deepEqual([r.title, r.project?.id, r.areaId], ["Ship it", "p1", "a1"]);
  });
  it("a second project replaces the first one's text", () => {
    const first = typeAndPick(EMPTY_DRAFT, "Ship @m", mogoj).draft;
    const { draft, caret } = typeAndPick(first, "now @o", { ...mogoj, id: "p2", name: "Other", areaId: "a2" });
    assert.equal(draft.text, "Ship now @Other ");
    assert.equal(caret, draft.text.length);
    assert.deepEqual([read(draft).project?.id, read(draft).areaId], ["p2", "a2"]);
  });
  it("an area that doesn't match clears the project; a matching one keeps it", () => {
    const p = typeAndPick(EMPTY_DRAFT, "Ship @m", mogoj).draft;
    assert.equal(read(typeAndPick(p, "#pe", personal).draft).project?.id, "p1");
    const other = typeAndPick(p, "#wo", work).draft;
    assert.deepEqual([other.text, read(other).project, read(other).areaId], ["Ship #Work ", null, "a2"]);
  });
  it("a project replaces an area it isn't in", () => {
    const a = typeAndPick(EMPTY_DRAFT, "Ship #wo", work).draft;
    const p = typeAndPick(a, "@mo", mogoj).draft;
    assert.deepEqual([p.text, read(p).areaId], ["Ship @Mogoj App ", "a1"]);
  });
  it("a priority is inserted as text", () => {
    const { draft } = typeAndPick(EMPTY_DRAFT, "Ship !h", { kind: "priority", id: "high", name: "high" });
    assert.deepEqual([draft.text, read(draft).priority, read(draft).title], ["Ship !high ", "high", "Ship"]);
  });
  it("a picked priority replaces the current one, wherever it sits", () => {
    const d = type("!h ship !low");
    const { draft, caret } = pick(d, menuAt(d, 2, NOW)!, { kind: "priority", id: "high", name: "high" });
    assert.deepEqual([draft.text, caret, read(draft).priority], ["!high ship", 6, "high"]);
  });
  it("editing inside a picked name turns it back into text", () => {
    const d = typeAndPick(EMPTY_DRAFT, "Ship @m", mogoj).draft;
    const r = read(type("Ship @Moj App ", d));
    assert.deepEqual([r.project, r.title], [null, "Ship @Moj App"]);
  });
});

describe("capture draft: the menu", () => {
  it("closes once the text is recognised, dismissed, or on a later line", () => {
    assert.ok(menuAt(type("x !hi"), 5, NOW));
    assert.equal(menuAt(type("x !high"), 7, NOW), null);
    const d = type("x !high");
    assert.equal(menuAt(dismissToken(d, read(d).tokens[0]!), 7, NOW), null);
    assert.equal(menuAt(type("Title\n@mo"), 9, NOW), null);
    assert.ok(menuAt(type("\n@mo"), 4, NOW));
  });
});

describe("capture draft: dates share one value with the picker", () => {
  const jan5 = { dueDate: "2027-01-05T12:00:00.000Z", remindAt: "2027-01-05T03:00:00.000Z", recurrence: null };
  it("changing the control removes the matching text", () => {
    const d = setDate(type("Call mum today at 2pm about rent"), jan5, NOW);
    assert.equal(d.text, "Call mum about rent");
    assert.deepEqual(read(d).date, jan5);
  });
  it("saving the picker unchanged leaves the text alone", () => {
    const d = type("Call mum today at 2pm");
    assert.equal(setDate(d, read(d).date, NOW), d);
  });
  it("text typed after the control wins", () => {
    const d = setDate(EMPTY_DRAFT, jan5, NOW);
    assert.equal(read(type("Call friday", d)).date?.dueDate, "2027-01-01T12:00:00.000Z");
    assert.equal(read(type("Call 2pm", d)).date?.remindAt, "2027-01-05T08:00:00.000Z");
  });
  it("removing the pill clears it, and an earlier date in the title doesn't take over", () => {
    const d = setDate(type("Move today to friday"), null, NOW);
    assert.deepEqual([d.text, read(d).date, read(d).title], ["Move today to", null, "Move today to"]);
  });
});

describe("capture draft: back to plain text", () => {
  it("a dismissed token stays plain until its own text changes", () => {
    let d = type("Watch today");
    d = dismissToken(d, read(d).tokens[0]!);
    assert.equal(read(d).date, null);
    assert.equal(read(type("Please watch today", d)).date, null);
    assert.equal(read(type("Watch toda", d)).date, null);
    assert.ok(read(type("Watch today", type("Watch toda", d))).date);
  });
  it("a dismissed project keeps its text in the title", () => {
    const d = typeAndPick(EMPTY_DRAFT, "Ship @m", mogoj).draft;
    const plain = dismissToken(d, read(d).tokens[0]!);
    assert.deepEqual([read(plain).project, read(plain).title], [null, "Ship @Mogoj App"]);
  });
  it("clearing a kind removes its text", () => {
    assert.equal(clearKinds(type("Ship !low !high"), ["priority"], NOW).text, "Ship !low");
    assert.equal(read(clearKinds(type("Ship !low !high"), ["priority"], NOW)).priority, null);
  });
});

describe("captureInput", () => {
  it("plain text sends exactly what it always sent", () => {
    assert.deepEqual(captureInput(read(type("Buy milk!")), "task"), { title: "Buy milk!", type: "task", attachments: [] });
  });
  it("only the title line is read; the rest is the body", () => {
    const item = captureInput(read(type("Call mum tomorrow\nask about friday !low")), "note")!;
    assert.deepEqual([item.title, item.dueDate, item.priority], ["Call mum", new Date("2026-12-30T12:00:00.000Z"), undefined]);
    assert.match(JSON.stringify(item.body), /ask about friday !low/);
  });
  it("sends the project alone (it implies the area), else the area", () => {
    const p = captureInput(read(typeAndPick(EMPTY_DRAFT, "Ship 2pm !high @m", mogoj).draft), "task")!;
    assert.deepEqual([p.projectId, "areaId" in p, p.priority, p.remindAt], ["p1", false, "high", new Date("2026-12-29T08:00:00.000Z")]);
    assert.equal(captureInput(read(typeAndPick(EMPTY_DRAFT, "Ship #w", work).draft), "task")!.areaId, "a2");
  });
  it("nothing but tokens is not a capture, even with a body", () => {
    assert.equal(captureInput(read(type("today 2pm")), "task"), null);
    assert.equal(captureInput(read(type("today\nbuy milk")), "task"), null);
  });
  it("a separate description replaces the body", () => {
    assert.match(JSON.stringify(captureInput(read(type("Call")), "task", "at noon")!.body), /at noon/);
  });
});
