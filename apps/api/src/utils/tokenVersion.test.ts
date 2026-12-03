import { test } from "node:test";
import assert from "node:assert/strict";
import { signAccessToken, verifyAccessToken } from "./generateToken.js";
import { isTokenVersionCurrent } from "./tokenVersion.js";

test("access tokens carry the user's token version", () => {
  const payload = verifyAccessToken(signAccessToken("u1", 3));
  assert.equal(payload.sub, "u1");
  assert.equal(payload.tv, 3);
});

test("a token is current only while its version matches the user's", () => {
  assert.equal(isTokenVersionCurrent({ sub: "u1", tv: 2 }, { tokenVersion: 2 }), true);
  assert.equal(isTokenVersionCurrent({ sub: "u1", tv: 1 }, { tokenVersion: 2 }), false);
});

test("a deleted user's token is not current", () => {
  assert.equal(isTokenVersionCurrent({ sub: "u1", tv: 0 }, null), false);
});

test("tokens issued before versioning count as version 0, so existing sessions survive the deploy", () => {
  assert.equal(isTokenVersionCurrent({ sub: "u1" }, { tokenVersion: 0 }), true);
  assert.equal(isTokenVersionCurrent({ sub: "u1" }, { tokenVersion: 1 }), false);
});
