import { test } from "node:test";
import assert from "node:assert/strict";
import { decideRefresh } from "./refreshPolicy.js";

const now = new Date("2026-12-02T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const live = { revokedAt: null, expiresAt: new Date(now.getTime() + 86_400_000) };
const revoked = { ...live, revokedAt: ago(3_600_000) };

test("an unknown token is rejected", () => {
  assert.equal(decideRefresh({ token: null, successor: null, successorUsed: false }, now), "reject");
});

test("a live token rotates", () => {
  assert.equal(decideRefresh({ token: live, successor: null, successorUsed: false }, now), "rotate");
});

test("an expired token is rejected without revoking the family", () => {
  assert.equal(decideRefresh({ token: { ...live, expiresAt: ago(1) }, successor: null, successorUsed: false }, now), "reject");
});

test("a rotated token whose successor was never used is a lost response: replay it, however late", () => {
  assert.equal(decideRefresh({ token: revoked, successor: live, successorUsed: false }, now), "replay");
});

test("a rotated token whose successor was used is reuse: revoke everything", () => {
  assert.equal(decideRefresh({ token: revoked, successor: revoked, successorUsed: true }, now), "revokeAll");
});

test("a logged-out token (no successor) is only rejected", () => {
  assert.equal(decideRefresh({ token: revoked, successor: null, successorUsed: false }, now), "reject");
});

test("a successor ended by logout or a Google takeover is not theft, and is not handed out", () => {
  assert.equal(decideRefresh({ token: revoked, successor: revoked, successorUsed: false }, now), "reject");
});

test("an expired successor is not handed out", () => {
  assert.equal(decideRefresh({ token: revoked, successor: { ...live, expiresAt: ago(1) }, successorUsed: false }, now), "reject");
});
