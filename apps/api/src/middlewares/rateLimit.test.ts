import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import app from "../app.js";
import { signAccessToken } from "../utils/generateToken.js";

// Every request here comes from one address, like web users behind the same proxy or office network.
let server: Server;
let url: string;

before(async () => {
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/health`;
});
after(() => server.close());

const remaining = async (headers: Record<string, string> = {}) =>
  Number((await fetch(url, { headers })).headers.get("ratelimit-remaining"));
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const cookie = (token: string) => ({ Cookie: `mogoj_access_token=${token}` });

test("signed-in users on one address each get their own allowance", async () => {
  const first = await remaining(bearer(signAccessToken("user-a")));
  assert.equal(await remaining(bearer(signAccessToken("user-a"))), first - 1);
  assert.equal(await remaining(bearer(signAccessToken("user-b"))), first);
});

test("web (cookie) and phone (Bearer) requests share the same user's allowance", async () => {
  const phone = await remaining(bearer(signAccessToken("user-c")));
  assert.equal(await remaining(cookie(signAccessToken("user-c"))), phone - 1);
});

test("made-up tokens don't buy a fresh allowance: they count against the address", async () => {
  const anonymous = await remaining();
  assert.equal(await remaining(bearer("made-up-1")), anonymous - 1);
  assert.equal(await remaining(cookie("made-up-2")), anonymous - 2);
});
