import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import app from "../../app.js";

// Runs the real Express stack in-process. None of these requests reaches the database:
// logout without a refresh token and logins that fail validation stop before any query.
let server: Server;
let base: string;

before(async () => {
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/auth`;
});
after(() => server.close());

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

test("web logout still ends the session after the 15-minute CSRF cookie has expired", async () => {
  const res = await post("/logout", {}, { Cookie: "mogoj_access_token=expired" });
  assert.equal(res.status, 200);
  const cleared = res.headers.getSetCookie().join("\n");
  assert.match(cleared, /mogoj_refresh_token=;/);
});

test("mobile logout is not blocked by an expired access token", async () => {
  const res = await post("/logout", {}, { "X-Client-Type": "mobile", Authorization: "Bearer expired" });
  assert.notEqual(res.status, 401);
});

test("bad logins for one email do not lock out a different email from the same address", async () => {
  for (let i = 0; i < 10; i++) await post("/login", { email: "attacker@example.test" });
  const attacker = await post("/login", { email: "attacker@example.test" });
  const victim = await post("/login", { email: "victim@example.test" });
  assert.equal(attacker.status, 429, "the attacked email is still limited");
  assert.equal(victim.status, 400, "another user on the same address is not limited");
});

test("a web refresh that cannot succeed clears the session cookies (no login/home redirect loop)", async () => {
  const res = await post("/refresh", {}, { Cookie: "mogoj_csrf_token=stale" });
  assert.equal(res.status, 401);
  const cleared = res.headers.getSetCookie().join("\n");
  assert.match(cleared, /mogoj_csrf_token=;/);
  assert.match(cleared, /mogoj_access_token=;/);
});

test("silent token refresh is never rate limited (refresh tokens are not guessable)", async () => {
  const statuses: number[] = [];
  for (let i = 0; i < 15; i++) statuses.push((await post("/refresh", {})).status);
  assert.ok(!statuses.includes(429), `statuses: ${statuses.join(",")}`);
});
