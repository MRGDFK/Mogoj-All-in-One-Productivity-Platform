import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { newPasswordSchema, passwordRules, passwordsMatch, passwordStrength } from "./password";
import { loginSchema, registerSchema, resetPasswordSchema } from "./schemas/auth.schema";

const met = (password: string) => passwordRules(password).filter((r) => r.met).map((r) => r.id);
const accepts = (password: string) => newPasswordSchema.safeParse(password).success;

describe("passwordRules", () => {
  it("ticks each rule on its own", () => {
    assert.deepEqual(met(""), []);
    assert.deepEqual(met("A"), ["capital"]);
    assert.deepEqual(met("a"), ["small"]);
    assert.deepEqual(met("!"), ["special"]);
    assert.deepEqual(met("12345678"), ["length"]);
    assert.deepEqual(met("Abcdef1!"), ["length", "capital", "small", "special"]);
  });

  it("numbers, spaces and letters of any script are not special characters", () => {
    for (const text of ["7", " ", "é", "কি"]) assert.ok(!met(text).includes("special"), text);
    for (const text of ["-", "_", "@", "€", "🙂"]) assert.ok(met(text).includes("special"), text);
  });
});

describe("newPasswordSchema", () => {
  it("accepts a password exactly when every rule is ticked", () => {
    for (const p of ["Abcdef1!", "Abc!", "abcdef1!", "ABCDEF1!", "Abcdefg1", "", "Correct-horse-battery"]) {
      assert.equal(accepts(p), passwordRules(p).every((r) => r.met), p);
    }
  });

  it("says what is missing, and nothing else", () => {
    const parsed = newPasswordSchema.safeParse("abcdefgh");
    assert.deepEqual(parsed.error?.issues.map((i) => i.message), ["Password needs one capital letter", "Password needs one special character"]);
  });

  it("still refuses more than 72 characters, which bcrypt would cut off", () => {
    assert.equal(accepts(`Aa!${"x".repeat(69)}`), true);
    assert.equal(accepts(`Aa!${"x".repeat(70)}`), false);
  });

  it("guards sign-up and reset, but not logging in with an older password", () => {
    assert.equal(registerSchema.safeParse({ name: "Eve", email: "a@b.co", password: "password123" }).success, false);
    assert.equal(resetPasswordSchema.safeParse({ token: "t", password: "password123" }).success, false);
    assert.equal(loginSchema.safeParse({ email: "a@b.co", password: "password123" }).success, true);
  });
});

describe("passwordsMatch", () => {
  it("needs the second field to be filled in and identical", () => {
    assert.equal(passwordsMatch("", ""), false);
    assert.equal(passwordsMatch("Abcdef1!", "Abcdef1"), false);
    assert.equal(passwordsMatch("Abcdef1!", "abcdef1!"), false);
    assert.equal(passwordsMatch("Abcdef1!", "Abcdef1!"), true);
  });
});

describe("passwordStrength", () => {
  const level = (password: string, known?: string[]) => passwordStrength(password, known).level;

  it("is empty until something is typed", () => {
    assert.deepEqual(passwordStrength(""), { score: 0, level: null });
  });

  it("calls guessable passwords weak even when they pass every rule", () => {
    for (const p of ["Password1!", "P@ssw0rd!", "Abcdefgh!", "Aaaaaaaa!", "Qwerty123!", "Ab1!Ab1!Ab1!", "Dhaka2026!"]) {
      assert.ok(passwordRules(p).every((r) => r.met), `${p} should pass the rules`);
      assert.equal(level(p), "Weak", p);
    }
  });

  it("rises with length and variety", () => {
    assert.equal(level("Rk7!mq"), "Weak");
    assert.equal(level("Rk7!mqzw"), "Good");
    assert.equal(level("Rk7!mqzwT4x"), "Strong");
    assert.equal(level("Correct-horse-battery"), "Strong");
  });

  it("stays below Good while a rule is unmet, however long the password is", () => {
    assert.equal(level("correct horse battery staple"), "Fair");
  });

  it("does not count the person's own name or email", () => {
    assert.equal(level("Zubayer-Karim"), "Strong");
    assert.equal(level("Zubayer-Karim", ["Zubayer Karim", "zk@example.test"]), "Weak");
    assert.equal(level("Rk7!mqzwT4x", ["", "R", "@"]), "Strong"); // too short to mean anything
  });

  it("keeps the score between 0 and 1", () => {
    for (const p of ["a", "Abcdef1!", "x".repeat(72), "Rk7!mqzwT4x".repeat(6)]) {
      const { score } = passwordStrength(p);
      assert.ok(score > 0 && score <= 1, `${p}: ${score}`);
    }
  });
});
