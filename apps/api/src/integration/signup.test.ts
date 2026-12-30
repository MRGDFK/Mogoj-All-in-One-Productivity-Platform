import { after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { close, prisma, send } from "./testApi.js";

const { env } = await import("../config/env.js");
const email = `launch-${crypto.randomUUID()}@example.test`;
const register = () => send("POST", "/auth/register", { name: "Launch", email, password: "Correct-horse-battery" });

afterEach(() => {
  env.REGISTRATION_OPENS_AT = undefined;
  env.ALLOW_REGISTRATION = true;
});
after(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await close();
});

test("before the opening nobody can sign up, and the answer names the day", async () => {
  env.REGISTRATION_OPENS_AT = "2999-01-01T00:00:00+06:00";
  assert.deepEqual((await send("GET", "/auth/signup-status")).data, { open: false, opensAt: "2999-01-01T00:00:00+06:00" });
  const res = await register();
  assert.equal(res.status, 403, res.text);
  assert.match(res.text, /Signup opens on January 1/);
  assert.equal(await prisma.user.count({ where: { email } }), 0);
});

test("the master switch keeps signup closed after the opening", async () => {
  env.REGISTRATION_OPENS_AT = "2020-01-01T00:00:00+06:00";
  env.ALLOW_REGISTRATION = false;
  assert.deepEqual((await send("GET", "/auth/signup-status")).data, { open: false, opensAt: null });
  assert.equal((await register()).status, 403);
});

test("once the opening has passed, signup works without a restart", async () => {
  env.REGISTRATION_OPENS_AT = new Date(Date.now() + 700).toISOString();
  assert.equal((await register()).status, 403);
  await new Promise((r) => setTimeout(r, 800));
  assert.deepEqual((await send("GET", "/auth/signup-status")).data, { open: true, opensAt: null });
  assert.equal((await register()).status, 201);
});
