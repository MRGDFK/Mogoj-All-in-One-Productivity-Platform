import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createInboxItemSchema,
  createNoteSchema,
  createResourceSchema,
  createTaskSchema,
  resourceQuerySchema,
  tagSchema,
  taskQuerySchema,
  updateProfileSchema,
} from "./index";

const KB = 1024;
const PROJECT_ID = "cjld2cjxh0000qzrmn831i7rn"; // any valid cuid: notes must belong to something
const docOfSize = (bytes: number) => ({
  type: "doc" as const,
  content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(bytes) }] }],
});
const deepDoc = (depth: number) => {
  let node: Record<string, unknown> = { type: "text", text: "deep" };
  for (let i = 0; i < depth; i++) node = { type: "blockquote", content: [node] };
  return { type: "doc" as const, content: [node] };
};

describe("rich-text document limits", () => {
  it("accepts ordinary task, note and inbox documents", () => {
    assert.ok(createTaskSchema.safeParse({ title: "t", description: docOfSize(10 * KB) }).success);
    assert.ok(createNoteSchema.safeParse({ projectId: PROJECT_ID, title: "n", content: docOfSize(10 * KB) }).success);
    assert.ok(createInboxItemSchema.safeParse({ title: "i", body: docOfSize(10 * KB) }).success);
  });

  it("rejects task, note and inbox documents over 128 KB", () => {
    assert.equal(createTaskSchema.safeParse({ title: "t", description: docOfSize(129 * KB) }).success, false);
    assert.equal(createNoteSchema.safeParse({ projectId: PROJECT_ID, title: "n", content: docOfSize(129 * KB) }).success, false);
    assert.equal(createInboxItemSchema.safeParse({ title: "i", body: docOfSize(129 * KB) }).success, false);
  });

  it("allows long-form resource pages up to 512 KB, not beyond", () => {
    assert.ok(createResourceSchema.safeParse({ projectIds: [PROJECT_ID], type: "note", title: "r", content: docOfSize(300 * KB) }).success);
    assert.equal(createResourceSchema.safeParse({ projectIds: [PROJECT_ID], type: "note", title: "r", content: docOfSize(513 * KB) }).success, false);
  });

  it("lets a note resource have no area or project, but a link still needs its url", () => {
    assert.ok(createResourceSchema.safeParse({ type: "note", title: "scratch" }).success);
    assert.equal(createResourceSchema.safeParse({ type: "link", title: "docs" }).success, false);
  });

  it("rejects pathologically nested documents", () => {
    assert.ok(createTaskSchema.safeParse({ title: "t", description: deepDoc(10) }).success);
    assert.equal(createTaskSchema.safeParse({ title: "t", description: deepDoc(100) }).success, false);
  });
});

describe("other unbounded inputs", () => {
  it("caps preferences at 16 KB", () => {
    assert.ok(updateProfileSchema.safeParse({ preferences: { theme: "dark" } }).success);
    assert.equal(updateProfileSchema.safeParse({ preferences: { blob: "x".repeat(17 * KB) } }).success, false);
  });

  it("caps avatar URLs, tag colours and search strings", () => {
    assert.equal(updateProfileSchema.safeParse({ avatar: `https://a.example/${"x".repeat(2100)}` }).success, false);
    assert.equal(tagSchema.safeParse({ name: "t", color: "x".repeat(33) }).success, false);
    assert.equal(taskQuerySchema.safeParse({ q: "x".repeat(201) }).success, false);
    assert.equal(taskQuerySchema.safeParse({ tag: "x".repeat(201) }).success, false);
    assert.equal(resourceQuerySchema.safeParse({ q: "x".repeat(201) }).success, false);
  });
});
