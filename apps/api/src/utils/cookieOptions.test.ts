import { test } from "node:test";
import assert from "node:assert/strict";
import { env } from "../config/env.js";
import { accessTokenCookieOptions, csrfTokenCookieOptions, refreshTokenCookieOptions } from "./cookieOptions.js";

const DAY = 24 * 60 * 60 * 1000;

test("every auth cookie has an explicit lifetime (none is a session cookie)", () => {
  for (const options of [accessTokenCookieOptions, refreshTokenCookieOptions, csrfTokenCookieOptions]) {
    assert.ok(typeof options.maxAge === "number" && options.maxAge > 0);
  }
});

test("the refresh cookie lives REFRESH_TOKEN_TTL_DAYS", () => {
  assert.equal(refreshTokenCookieOptions.maxAge, env.REFRESH_TOKEN_TTL_DAYS * DAY);
});

test("the CSRF cookie lives as long as the refresh token: it is the middleware's session hint", () => {
  assert.equal(csrfTokenCookieOptions.maxAge, refreshTokenCookieOptions.maxAge);
});
