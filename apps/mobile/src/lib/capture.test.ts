import { test } from "node:test";
import assert from "node:assert/strict";
import { appendHeard, buildCapture, fillFromDictation } from "./capture";
import { newCaptureOp } from "./outbox";

test("full-page capture: dictation fills an empty box, then continues the text", () => {
  assert.equal(appendHeard("", " buy milk "), "buy milk");
  assert.equal(appendHeard("Groceries\nbuy milk  ", "and eggs"), "Groceries\nbuy milk and eggs");
  assert.equal(appendHeard("keep", "   "), "keep");
});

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

// Same rules as apps/web/lib/inboxCapture.ts (web Quick Capture).

test("empty or whitespace-only text captures nothing", () => {
  assert.equal(buildCapture("", "task"), null);
  assert.equal(buildCapture("   \n\t \n", "idea"), null);
});

test("a single line is the title, with no body", () => {
  assert.deepEqual(buildCapture("  Renew passport  ", "task"), { title: "Renew passport", type: "task" });
});

test("the first line is the title and the rest become body paragraphs", () => {
  assert.deepEqual(buildCapture("Garden ideas\nraised beds\n\nherb spiral", "idea"), {
    title: "Garden ideas",
    type: "idea",
    body: {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "raised beds" }] },
        { type: "paragraph", content: [{ type: "text", text: "herb spiral" }] },
      ],
    },
  });
});

test("leading blank lines are skipped when picking the title", () => {
  assert.equal(buildCapture("\n\n  Call mum\n", "task")?.title, "Call mum");
});

test("a first line over 300 chars is cut for the title and kept whole in the body", () => {
  const long = "x".repeat(350);
  const c = buildCapture(long, "note")!;
  assert.equal(c.title.length, 300);
  assert.equal((c.body!.content![0] as { content: { text: string }[] }).content[0]!.text, long);
});

test("a capture op carries the type and body to POST /inbox", () => {
  const cid = "00000000-0000-4000-8000-000000000001";
  const op = newCaptureOp("Garden ideas", cid, 1, { type: "idea", body: buildCapture("t\nraised beds", "idea")!.body });
  assert.deepEqual(op.input, {
    title: "Garden ideas",
    clientId: cid,
    type: "idea",
    body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "raised beds" }] }] },
  });
});

test("a capture op without extras stays exactly as before", () => {
  const cid = "00000000-0000-4000-8000-000000000002";
  assert.deepEqual(newCaptureOp("x", cid, 1).input, { title: "x", clientId: cid });
});
