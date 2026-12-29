import { after, test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { close, mail, mailbox, prisma, send, signUp } from "./testApi.js";

const created: string[] = [];
async function newUser(label = "account") {
  const user = await signUp(label);
  created.push(user.id);
  return user;
}
after(async () => {
  await prisma.user.deleteMany({ where: { id: { in: created } } });
  await close();
});

const mailsTo = (email: string, page: string) => mailbox.filter((m) => m.to === email && m.text.includes(`/${page}#token=`));
function linkToken(email: string, page: string): string {
  const token = mailsTo(email, page).at(-1)?.text.match(/#token=(\S+)/)?.[1];
  assert.ok(token, `no ${page} link was emailed to ${email}`);
  return token;
}
const login = (email: string, password: string) => send("POST", "/auth/login", { email, password });
const NEW_PASSWORD = "A-brand-new-password";

test("forgot password: the emailed link sets a new password and ends every session", async () => {
  const user = await newUser();
  const asked = await send("POST", "/auth/forgot-password", { email: user.email.toUpperCase() });
  assert.equal(asked.status, 200, asked.text);

  const res = await send("POST", "/auth/reset-password", { token: linkToken(user.email, "reset-password"), password: NEW_PASSWORD });
  assert.equal(res.status, 200, res.text);
  assert.equal((await login(user.email, user.password)).status, 401, "the old password still works");
  assert.equal((await login(user.email, NEW_PASSWORD)).status, 200);
  assert.equal((await user.as("GET", "/auth/me")).status, 401, "a signed-in device stayed signed in");
  assert.equal((await send("POST", "/auth/refresh", { refreshToken: user.refreshToken })).status, 401);
});

test("a new password has to pass the rules on sign-up and reset, and a refused reset leaves the link usable", async () => {
  const user = await newUser();
  await send("POST", "/auth/forgot-password", { email: user.email });
  const token = linkToken(user.email, "reset-password");
  for (const weak of ["Short-1", "no-capital-letter", "NO-SMALL-LETTER", "NoSpecialCharacter1"]) {
    const email = `weak-${crypto.randomUUID()}@example.test`;
    assert.equal((await send("POST", "/auth/register", { name: "Weak", email, password: weak })).status, 400, `sign-up took "${weak}"`);
    assert.equal((await send("POST", "/auth/reset-password", { token, password: weak })).status, 400, `reset took "${weak}"`);
  }
  assert.equal((await send("POST", "/auth/reset-password", { token, password: NEW_PASSWORD })).status, 200);
});

test("a password from before the rules still logs in", async () => {
  const user = await newUser();
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash("password123", 4) } });
  assert.equal((await login(user.email, "password123")).status, 200);
});

test("a reset link works once, even when two requests race", async () => {
  const user = await newUser();
  await send("POST", "/auth/forgot-password", { email: user.email });
  const token = linkToken(user.email, "reset-password");
  const race = await Promise.all(["First-password", "Second-password"].map((password) => send("POST", "/auth/reset-password", { token, password })));
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 400]);
  assert.equal((await send("POST", "/auth/reset-password", { token, password: NEW_PASSWORD })).status, 400);
});

test("forgot password gives the same answer for an unknown email and sends nothing", async () => {
  const user = await newUser();
  const unknown = `nobody-${crypto.randomUUID()}@example.test`;
  const known = await send("POST", "/auth/forgot-password", { email: user.email });
  const missing = await send("POST", "/auth/forgot-password", { email: unknown });
  assert.equal(known.status, 200);
  assert.deepEqual([missing.status, missing.text], [known.status, known.text]);
  assert.equal(mailbox.filter((m) => m.to === unknown).length, 0);
});

test("reset refuses made-up tokens, email-confirmation tokens and session tokens", async () => {
  const user = await newUser();
  const session = await login(user.email, user.password);
  for (const token of ["nonsense", linkToken(user.email, "verify-email"), session.data.accessToken, session.data.refreshToken]) {
    assert.equal((await send("POST", "/auth/reset-password", { token, password: NEW_PASSWORD })).status, 400);
  }
  assert.equal((await login(user.email, user.password)).status, 200);
});

test("a reset link is not a sign-in token", async () => {
  const user = await newUser();
  await send("POST", "/auth/forgot-password", { email: user.email });
  const res = await send("GET", "/auth/me", undefined, { Authorization: `Bearer ${linkToken(user.email, "reset-password")}` });
  assert.equal(res.status, 401);
});

test("a Google-only account can add a password through the reset email", async () => {
  const user = await newUser();
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: null } });
  await send("POST", "/auth/forgot-password", { email: user.email });
  await send("POST", "/auth/reset-password", { token: linkToken(user.email, "reset-password"), password: NEW_PASSWORD });
  assert.equal((await login(user.email, NEW_PASSWORD)).status, 200);
});

test("one address can't flood someone's inbox with reset emails", async () => {
  const user = await newUser();
  const statuses: number[] = [];
  for (let i = 0; i < 4; i++) statuses.push((await send("POST", "/auth/forgot-password", { email: user.email })).status);
  assert.deepEqual(statuses, [200, 200, 200, 429]);
});

test("signing up emails a confirmation link; opening it confirms the address", async () => {
  const user = await newUser();
  assert.equal((await user.as("GET", "/auth/me")).data.emailVerifiedAt, null);

  const res = await send("POST", "/auth/verify-email", { token: linkToken(user.email, "verify-email") });
  assert.equal(res.status, 200, res.text);
  assert.ok((await user.as("GET", "/auth/me")).data.emailVerifiedAt);
  assert.equal((await send("POST", "/auth/verify-email", { token: "nonsense" })).status, 400);
});

test("a reset link proves the address too", async () => {
  const user = await newUser();
  await send("POST", "/auth/forgot-password", { email: user.email });
  await send("POST", "/auth/reset-password", { token: linkToken(user.email, "reset-password"), password: NEW_PASSWORD });
  assert.ok((await login(user.email, NEW_PASSWORD)).data.user.emailVerifiedAt);
});

test("the confirmation email can be sent again until the address is confirmed", async () => {
  const user = await newUser();
  assert.equal((await user.as("POST", "/auth/resend-verification")).status, 200);
  assert.equal(mailsTo(user.email, "verify-email").length, 2);
  await send("POST", "/auth/verify-email", { token: linkToken(user.email, "verify-email") });
  assert.equal((await user.as("POST", "/auth/resend-verification")).status, 200);
  assert.equal(mailsTo(user.email, "verify-email").length, 2);
});

test("sign-up still works while email is down, but a reset request says it failed", async () => {
  mail.failing = true;
  try {
    const user = await newUser();
    assert.equal((await user.as("GET", "/auth/me")).status, 200);
    assert.equal((await send("POST", "/auth/forgot-password", { email: user.email })).status, 503);
  } finally {
    mail.failing = false;
  }
});

test("deleting an account needs its email, removes everything it owned and touches nobody else", async () => {
  const [user, other] = [await newUser("leaver"), await newUser("stayer")];
  for (const u of [user, other]) {
    const area = await u.as("POST", "/areas", { name: "Area" });
    const project = await u.as("POST", "/projects", { name: "Project", areaId: area.data.id });
    const task = await u.as("POST", "/tasks", { title: "Task", projectId: project.data.id });
    await u.as("POST", `/tasks/${task.data.id}/subtasks`, { title: "Subtask" });
    await u.as("POST", `/tasks/${task.data.id}/worklogs`, { body: "Log" });
    const resource = await u.as("POST", "/resources", { title: "Resource", type: "note", taskIds: [task.data.id], tags: [{ name: "t", color: "red" }] });
    await u.as("POST", "/notes", { title: "Note", resourceId: resource.data.id });
    await u.as("POST", "/inbox", { title: "Inbox", projectId: project.data.id });
    await u.as("PUT", "/journal/day/2026-01-02", { highlight: "Day" });
  }
  const owned = async (userId: string) => {
    const where = { userId };
    return Promise.all([
      prisma.area.count({ where }), prisma.project.count({ where }), prisma.task.count({ where }), prisma.workLog.count({ where }),
      prisma.resource.count({ where }), prisma.tag.count({ where }), prisma.note.count({ where }), prisma.inboxItem.count({ where }),
      prisma.journalEntry.count({ where }), prisma.activityLog.count({ where }), prisma.refreshToken.count({ where }),
    ]);
  };
  const othersBefore = await owned(other.id);
  assert.ok(othersBefore.every((n) => n > 0), "the fixture should fill every table");

  assert.equal((await user.as("DELETE", "/auth/account", { email: other.email })).status, 400);
  assert.equal((await user.as("DELETE", "/auth/account", {})).status, 400);
  assert.deepEqual(await owned(user.id), othersBefore, "a refused delete must change nothing");
  assert.equal((await send("DELETE", "/auth/account", { email: user.email })).status, 401);

  const res = await user.as("DELETE", "/auth/account", { email: user.email.toUpperCase() });
  assert.equal(res.status, 200, res.text);
  assert.ok((await owned(user.id)).every((n) => n === 0));
  assert.equal(await prisma.user.findUnique({ where: { id: user.id } }), null);
  assert.equal((await user.as("GET", "/auth/me")).status, 401);
  assert.equal((await login(user.email, user.password)).status, 401);
  assert.deepEqual(await owned(other.id), othersBefore);
});
