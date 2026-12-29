import { test } from "node:test";
import assert from "node:assert/strict";
import type { InboxItem } from "@mogoj/shared";
import { ApiRequestError } from "./apiClient";
import {
  backoffMs,
  classifyFailure,
  flushQueue,
  mergeInbox,
  newCaptureOp,
  type CaptureOp,
} from "./outbox";

const NOW = 1_000_000;
const cid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const op = (n: number, extra: Partial<CaptureOp> = {}): CaptureOp => ({
  ...newCaptureOp({ title: `idea ${n}` }, cid(n), NOW - 1000 + n),
  ...extra,
});
const serverItem = (id: string, clientId: string | null, title = id): InboxItem =>
  ({ id, title, clientId, status: "captured", createdAt: "2026-11-29T00:00:00.000Z" }) as InboxItem;

test("newCaptureOp trims the title and carries the clientId", () => {
  const o = newCaptureOp({ title: "  buy milk  " }, cid(1), NOW);
  assert.equal(o.kind, "capture");
  assert.deepEqual(o.input, { title: "buy milk", clientId: cid(1) });
  assert.equal(o.id, cid(1));
  assert.equal(o.attempts, 0);
  assert.equal(o.nextAttemptAt, NOW);
  assert.equal(o.failed, undefined);
});

test("newCaptureOp rejects empty or too-long titles (shared schema)", () => {
  assert.throws(() => newCaptureOp({ title: "   " }, cid(1), NOW));
  assert.throws(() => newCaptureOp({ title: "x".repeat(301) }, cid(1), NOW));
});

test("classifyFailure: offline, 401, 408, 429 and 5xx retry; other 4xx fail", () => {
  for (const s of [0, 401, 408, 429, 500, 503]) assert.equal(classifyFailure(new ApiRequestError(s, "x")), "retry", String(s));
  for (const s of [400, 403, 404, 409, 422]) assert.equal(classifyFailure(new ApiRequestError(s, "x")), "fail", String(s));
  assert.equal(classifyFailure(new Error("bug")), "retry");
});

test("backoffMs doubles from 2s and caps at 60s", () => {
  assert.equal(backoffMs(1), 2000);
  assert.equal(backoffMs(2), 4000);
  assert.equal(backoffMs(5), 32000);
  assert.equal(backoffMs(6), 60000);
  assert.equal(backoffMs(20), 60000);
});

test("flushQueue sends in order and removes sent ops", async () => {
  const sent: string[] = [];
  const r = await flushQueue([op(1), op(2)], async (o) => void sent.push(o.input.clientId), NOW);
  assert.deepEqual(sent, [cid(1), cid(2)]);
  assert.deepEqual(r.queue, []);
  assert.deepEqual(r.sent, [cid(1), cid(2)]);
});

test("flushQueue stops at the first retryable failure and schedules a backoff", async () => {
  const sent: string[] = [];
  const r = await flushQueue(
    [op(1), op(2), op(3)],
    async (o) => {
      if (o.input.clientId === cid(2)) throw new ApiRequestError(0, "offline");
      sent.push(o.input.clientId);
    },
    NOW,
  );
  assert.deepEqual(sent, [cid(1)]);
  assert.deepEqual(r.queue.map((o) => o.id), [cid(2), cid(3)]);
  assert.equal(r.queue[0]!.attempts, 1);
  assert.equal(r.queue[0]!.nextAttemptAt, NOW + 2000);
  assert.equal(r.queue[0]!.error, "offline");
  assert.equal(r.queue[1]!.attempts, 0);
});

test("flushQueue marks a permanent failure and keeps going", async () => {
  const sent: string[] = [];
  const r = await flushQueue(
    [op(1), op(2)],
    async (o) => {
      if (o.input.clientId === cid(1)) throw new ApiRequestError(400, "Validation failed");
      sent.push(o.input.clientId);
    },
    NOW,
  );
  assert.deepEqual(sent, [cid(2)]);
  assert.equal(r.queue.length, 1);
  assert.equal(r.queue[0]!.failed, true);
  assert.equal(r.queue[0]!.error, "Validation failed");
});

test("flushQueue skips failed ops and waits for an op still in backoff", async () => {
  let calls = 0;
  const failed = op(1, { failed: true, error: "nope" });
  const waiting = op(2, { attempts: 1, nextAttemptAt: NOW + 500 });
  const r = await flushQueue([failed, waiting, op(3)], async () => void calls++, NOW);
  assert.equal(calls, 0);
  assert.deepEqual(r.queue.map((o) => o.id), [cid(1), cid(2), cid(3)]);
});

test("flushQueue sends an op whose backoff has passed", async () => {
  const r = await flushQueue([op(1, { attempts: 2, nextAttemptAt: NOW })], async () => {}, NOW);
  assert.deepEqual(r.queue, []);
});

test("mergeInbox shows unsynced captures first (newest first) with their state", () => {
  const merged = mergeInbox([serverItem("s1", null, "from web")], [op(1), op(2, { failed: true, error: "Validation failed" })]);
  assert.deepEqual(
    merged.map((m) => [m.key, m.title, m.sync]),
    [
      [cid(2), "idea 2", "failed"],
      [cid(1), "idea 1", "pending"],
      ["s1", "from web", "synced"],
    ],
  );
  assert.equal(merged[0]!.error, "Validation failed");
  assert.equal(merged[2]!.item?.id, "s1");
});

test("mergeInbox hides a pending capture once the server returns its clientId", () => {
  const merged = mergeInbox([serverItem("s9", cid(1), "idea 1")], [op(1)]);
  assert.deepEqual(merged.map((m) => [m.key, m.sync]), [["s9", "synced"]]);
});
