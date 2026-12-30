import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { openingDay, signupClosedMessage, signupRecheckMs, signupStatus } from "./signup";

const OPENS = "2027-01-01T00:00:00+06:00";
const at = (iso: string) => new Date(iso);

describe("signup opening", () => {
  it("is closed until the opening instant, then open", () => {
    assert.deepEqual(signupStatus({ allowed: true, opensAt: OPENS, now: at("2026-12-31T17:59:59.999Z") }), { open: false, opensAt: OPENS });
    assert.deepEqual(signupStatus({ allowed: true, opensAt: OPENS, now: at("2026-12-31T18:00:00Z") }), { open: true, opensAt: null });
  });

  it("the master switch wins, before and after the opening, and promises no date", () => {
    for (const now of ["2026-12-31T00:00:00Z", "2027-02-01T00:00:00Z"]) {
      assert.deepEqual(signupStatus({ allowed: false, opensAt: OPENS, now: at(now) }), { open: false, opensAt: null });
    }
  });

  it("without an opening time the switch alone decides", () => {
    assert.equal(signupStatus({ allowed: true, now: at("2020-01-01T00:00:00Z") }).open, true);
  });

  it("names the announced day, not the UTC one", () => {
    assert.equal(openingDay(OPENS), "January 1");
    assert.equal(signupClosedMessage({ open: false, opensAt: OPENS }), "Signup opens on January 1");
    assert.equal(signupClosedMessage({ open: false, opensAt: null }), "Registration is disabled");
  });

  it("asks again at the opening, at most hourly, and never in a tight loop", () => {
    const waiting = { open: false, opensAt: OPENS };
    assert.equal(signupRecheckMs(waiting, at("2026-12-31T17:50:00Z")), 10 * 60 * 1000 + 1000);
    assert.equal(signupRecheckMs(waiting, at("2026-12-30T00:00:00Z")), 60 * 60 * 1000);
    assert.equal(signupRecheckMs(waiting, at("2027-01-01T00:00:00Z")), 15_000);
    assert.equal(signupRecheckMs({ open: true, opensAt: null }, at("2026-12-30T00:00:00Z")), false);
    assert.equal(signupRecheckMs(undefined, at("2026-12-30T00:00:00Z")), false);
  });
});
