import { test } from "node:test";
import assert from "node:assert/strict";
import { decideGoogleSignIn } from "./googlePolicy.js";

const base = { linkedUserId: null, emailUserId: null, emailVerified: true, allowRegistration: true };

test("an already-linked Google account logs in, even if registration is off", () => {
  assert.deepEqual(decideGoogleSignIn({ ...base, linkedUserId: "u1", allowRegistration: false }), {
    kind: "login",
    userId: "u1",
  });
});

test("an existing account with the same verified email is linked", () => {
  assert.deepEqual(decideGoogleSignIn({ ...base, emailUserId: "u2" }), { kind: "link", userId: "u2" });
});

test("an unverified Google email never links or creates", () => {
  assert.deepEqual(decideGoogleSignIn({ ...base, emailUserId: "u2", emailVerified: false }), {
    kind: "reject",
    reason: "unverified",
  });
  assert.deepEqual(decideGoogleSignIn({ ...base, emailVerified: false }), { kind: "reject", reason: "unverified" });
});

test("a new email creates an account when registration is allowed", () => {
  assert.deepEqual(decideGoogleSignIn(base), { kind: "create" });
});

test("a new email is rejected when registration is off", () => {
  assert.deepEqual(decideGoogleSignIn({ ...base, allowRegistration: false }), {
    kind: "reject",
    reason: "registrationDisabled",
  });
});
