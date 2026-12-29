import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { createEmailToken, emailTokenMatches, emailTokenUserId } from "./emailToken.js";

const user = { id: "u1", email: "a@example.test", passwordHash: "hash-1", tokenVersion: 0 };

test("a token names its user and matches only its own purpose", () => {
  const token = createEmailToken("reset", user);
  assert.equal(emailTokenUserId(token), "u1");
  assert.equal(emailTokenMatches("reset", token, user), true);
  assert.equal(emailTokenMatches("verify", token, user), false);
});

test("a reset token dies when the password or the sessions change", () => {
  const token = createEmailToken("reset", user);
  assert.equal(emailTokenMatches("reset", token, { ...user, passwordHash: "hash-2" }), false);
  assert.equal(emailTokenMatches("reset", token, { ...user, tokenVersion: 1 }), false);
});

test("a token can't be used for another user", () => {
  assert.equal(emailTokenMatches("reset", createEmailToken("reset", user), { ...user, id: "u2" }), false);
});

test("reset links last 30 minutes, confirmation links 7 days", () => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  try {
    const reset = createEmailToken("reset", user);
    const verify = createEmailToken("verify", user);
    mock.timers.tick(29 * 60_000);
    assert.equal(emailTokenMatches("reset", reset, user), true);
    mock.timers.tick(2 * 60_000);
    assert.equal(emailTokenMatches("reset", reset, user), false);
    mock.timers.tick(6 * 86_400_000);
    assert.equal(emailTokenMatches("verify", verify, user), true);
    mock.timers.tick(86_400_000);
    assert.equal(emailTokenMatches("verify", verify, user), false);
  } finally {
    mock.timers.reset();
  }
});

test("garbage is refused, not thrown", () => {
  for (const bad of ["", "nonsense", "a.b.c"]) {
    assert.equal(emailTokenUserId(bad), null);
    assert.equal(emailTokenMatches("reset", bad, user), false);
  }
});
