import { test } from "node:test";
import assert from "node:assert/strict";
import { refreshTokenBodySchema } from "@mogoj/shared";
import { isMobileClient, parseBearerToken, shouldSkipCsrf } from "./clientAuth.js";

test("parseBearerToken returns the token for a valid Bearer header", () => {
  assert.equal(parseBearerToken("Bearer abc.def.ghi"), "abc.def.ghi");
  assert.equal(parseBearerToken("bearer abc"), "abc");
  assert.equal(parseBearerToken("  Bearer   abc  "), "abc");
});

test("parseBearerToken returns null when the header is missing or empty", () => {
  assert.equal(parseBearerToken(undefined), null);
  assert.equal(parseBearerToken(""), null);
  assert.equal(parseBearerToken("   "), null);
});

test("parseBearerToken returns null for a malformed Bearer header", () => {
  assert.equal(parseBearerToken("Bearer"), null);
  assert.equal(parseBearerToken("Bearer    "), null);
  assert.equal(parseBearerToken("Bearer a b"), null);
  assert.equal(parseBearerToken("Bearerabc"), null);
});

test("parseBearerToken returns null for another scheme", () => {
  assert.equal(parseBearerToken("Basic dXNlcjpwYXNz"), null);
  assert.equal(parseBearerToken("Token abc"), null);
});

test("isMobileClient is true only for X-Client-Type: mobile", () => {
  assert.equal(isMobileClient("mobile"), true);
  assert.equal(isMobileClient(" Mobile "), true);
  assert.equal(isMobileClient("web"), false);
  assert.equal(isMobileClient(""), false);
  assert.equal(isMobileClient(undefined), false);
  assert.equal(isMobileClient("mobile-ish"), false);
});

test("shouldSkipCsrf skips only for bearer-authenticated requests", () => {
  assert.equal(shouldSkipCsrf("bearer"), true);
  assert.equal(shouldSkipCsrf("cookie"), false);
  assert.equal(shouldSkipCsrf(undefined), false);
});

test("refreshTokenBodySchema requires a non-empty refreshToken", () => {
  assert.equal(refreshTokenBodySchema.safeParse({ refreshToken: "abc" }).success, true);
  assert.equal(refreshTokenBodySchema.safeParse({ refreshToken: "" }).success, false);
  assert.equal(refreshTokenBodySchema.safeParse({}).success, false);
  assert.equal(refreshTokenBodySchema.safeParse(undefined).success, false);
});
