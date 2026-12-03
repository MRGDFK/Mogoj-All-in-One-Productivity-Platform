import { test } from "node:test";
import assert from "node:assert/strict";
import { decideRefresh, ROTATION_GRACE_MS } from "./refreshPolicy.js";

const now = new Date("2026-12-02T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const live = { revokedAt: null, expiresAt: new Date(now.getTime() + 86_400_000) };

test("an unknown token is rejected", () => {
  assert.equal(decideRefresh(null, now), "reject");
});

test("a live token rotates", () => {
  assert.equal(decideRefresh(live, now), "rotate");
});

test("an expired token is rejected without revoking the family", () => {
  assert.equal(decideRefresh({ ...live, expiresAt: ago(1) }, now), "reject");
});

test("a token rotated moments ago (two tabs racing) is a race: no rotation, no family revoke", () => {
  assert.equal(decideRefresh({ ...live, revokedAt: ago(5_000) }, now), "race");
  assert.equal(decideRefresh({ ...live, revokedAt: ago(ROTATION_GRACE_MS) }, now), "race");
});

test("an expired token that was also rotated recently is still just rejected", () => {
  assert.equal(decideRefresh({ revokedAt: null, expiresAt: ago(1) }, now), "reject");
});

test("a token revoked longer ago is treated as reuse and revokes the family", () => {
  assert.equal(decideRefresh({ ...live, revokedAt: ago(ROTATION_GRACE_MS + 1) }, now), "revokeAll");
});
