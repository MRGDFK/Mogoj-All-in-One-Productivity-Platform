import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiRequestError } from "./apiClient";
import { attentionItems, buildCreate, flushQueue, newCreateOp, pendingCreates, type Op } from "./outbox";

const AREA = "cmarea00000000000000000001";
const PROJECT = "cmproj00000000000000000001";
const CID = "44444444-0000-4000-8000-000000000001";
const NOW = 1_000_000;
const ok = (r: ReturnType<typeof buildCreate>) => {
  assert.ok("input" in r, JSON.stringify(r));
  return r.input;
};

test("task: needs a title; area and project are optional; a chosen project wins", () => {
  assert.deepEqual(buildCreate("task", { title: " " , areaId: AREA }), { error: "Give it a title" });
  // A quick task: no area, no project
  assert.deepEqual(ok(buildCreate("task", { title: "Pay rent" })), { title: "Pay rent", priority: "medium" });
  assert.deepEqual(ok(buildCreate("task", { title: " Pay rent ", areaId: AREA, projectId: PROJECT })), {
    title: "Pay rent",
    priority: "medium",
    projectId: PROJECT,
  });
  assert.deepEqual(ok(buildCreate("task", { title: "Pay rent", areaId: AREA, priority: "high", dueDate: "2026-12-01T12:00:00.000Z" })), {
    title: "Pay rent",
    priority: "high",
    areaId: AREA,
    dueDate: "2026-12-01T12:00:00.000Z",
  });
});

test("project: the title becomes the name and it needs an area", () => {
  assert.deepEqual(buildCreate("project", { title: "Garden" }), { error: "Choose an area" });
  assert.deepEqual(ok(buildCreate("project", { title: "Garden", areaId: AREA })), { name: "Garden", areaId: AREA, priority: "medium" });
});

test("resource: note or link, in an area, a project or neither; a link needs a valid URL", () => {
  assert.deepEqual(ok(buildCreate("resource", { title: "Recipes", type: "note", areaId: AREA })), {
    title: "Recipes",
    type: "note",
    areaIds: [AREA],
    projectIds: [],
  });
  assert.deepEqual(ok(buildCreate("resource", { title: "Docs", type: "link", url: "https://expo.dev", projectId: PROJECT, areaId: AREA })), {
    title: "Docs",
    type: "link",
    url: "https://expo.dev",
    areaIds: [],
    projectIds: [PROJECT],
  });
  assert.deepEqual(buildCreate("resource", { title: "Docs", type: "link", areaId: AREA }), { error: "Add a link (https://…)" });
  assert.deepEqual(buildCreate("resource", { title: "Docs", type: "link", url: "expo dot dev", areaId: AREA }), { error: "Add a link (https://…)" });
  // A loose note belongs to nothing yet: it can be linked to an area or project later
  assert.deepEqual(ok(buildCreate("resource", { title: "Scratch", type: "note" })), { title: "Scratch", type: "note", areaIds: [], projectIds: [] });
});

test("newCreateOp carries the clientId into the request body", () => {
  const op = newCreateOp("task", ok(buildCreate("task", { title: "Pay rent", areaId: AREA })), CID, NOW);
  assert.equal(op.kind, "create");
  assert.equal(op.id, CID);
  assert.equal(op.title, "Pay rent");
  assert.equal(op.input.clientId, CID);
  assert.equal(newCreateOp("project", ok(buildCreate("project", { title: "Garden", areaId: AREA })), CID, NOW).title, "Garden");
});

test("creates replay through the outbox like everything else", async () => {
  const sent: Op[] = [];
  const queue: Op[] = [
    newCreateOp("task", ok(buildCreate("task", { title: "A", areaId: AREA })), CID, NOW),
    newCreateOp("project", ok(buildCreate("project", { title: "B", areaId: AREA })), CID.replace(/1$/, "2"), NOW),
  ];
  const r = await flushQueue(
    queue,
    async (op) => {
      sent.push(op);
      if (op.kind === "create" && op.entity === "project") throw new ApiRequestError(400, "Invalid areaId");
    },
    NOW,
  );
  assert.equal(sent.length, 2);
  assert.deepEqual(r.queue.map((o) => [o.id, o.failed]), [[CID.replace(/1$/, "2"), true]]);
});

test("pendingCreates lists unsynced creates of one kind, newest first, until the server has them", () => {
  const a = newCreateOp("task", ok(buildCreate("task", { title: "Older", areaId: AREA })), CID, NOW);
  const b = { ...newCreateOp("task", ok(buildCreate("task", { title: "Newer", areaId: AREA })), CID.replace(/1$/, "3"), NOW + 5), failed: true, error: "nope" };
  const p = newCreateOp("project", ok(buildCreate("project", { title: "P", areaId: AREA })), CID.replace(/1$/, "4"), NOW);
  assert.deepEqual(
    pendingCreates([a, b, p], "task", new Set()).map((r) => [r.title, r.sync, r.error]),
    [
      ["Newer", "failed", "nope"],
      ["Older", "pending", undefined],
    ],
  );
  assert.deepEqual(pendingCreates([a], "task", new Set([CID])), []);
});

test("a failed create shows up in Needs attention as 'New task'", () => {
  const op = { ...newCreateOp("task", ok(buildCreate("task", { title: "Pay rent", areaId: AREA })), CID, NOW), failed: true, error: "Invalid areaId" };
  assert.deepEqual(attentionItems([op]).map((i) => [i.title, i.action, i.error]), [["Pay rent", "New task", "Invalid areaId"]]);
});

test("a project can carry its icon, colour and end date", () => {
  assert.deepEqual(ok(buildCreate("project", { title: "Garden", areaId: AREA, icon: "Leaf", color: "#4ade80", dueDate: "2027-01-10T12:00:00.000Z" })), {
    name: "Garden",
    areaId: AREA,
    priority: "medium",
    icon: "Leaf",
    color: "#4ade80",
    endDate: "2027-01-10T12:00:00.000Z",
  });
});
