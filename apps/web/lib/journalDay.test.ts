// Run: pnpm --filter @mogoj/api exec tsx --test "<abs path to this file>"
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatJournalTitle, getJournalDay, greetingFor, parseJournalDay, shiftDay } from "./journalDay";

// Local wall-clock times: the journal day is the viewer's local date with a 4 AM cutoff.
const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min);

describe("getJournalDay", () => {
  it("23:59 belongs to the same day", () => {
    assert.equal(getJournalDay(at(2026, 12, 4, 23, 59)), "2026-12-04");
  });
  it("00:30 and 03:59 still belong to the previous day", () => {
    assert.equal(getJournalDay(at(2026, 12, 5, 0, 30)), "2026-12-04");
    assert.equal(getJournalDay(at(2026, 12, 5, 3, 59)), "2026-12-04");
  });
  it("04:00 starts the new day", () => {
    assert.equal(getJournalDay(at(2026, 12, 5, 4, 0)), "2026-12-05");
  });
  it("rolls back across month and year boundaries", () => {
    assert.equal(getJournalDay(at(2026, 3, 1, 2)), "2026-02-28");
    assert.equal(getJournalDay(at(2028, 3, 1, 2)), "2028-02-29");
    assert.equal(getJournalDay(at(2027, 1, 1, 1)), "2026-12-31");
  });
});

describe("formatJournalTitle", () => {
  it("formats a day key as '4 Dec 2026'", () => {
    assert.equal(formatJournalTitle("2026-12-04"), "4 Dec 2026");
    assert.equal(formatJournalTitle("2027-01-31"), "31 Jan 2027");
  });
});

describe("shiftDay", () => {
  it("moves a day key by whole days across month/year ends", () => {
    assert.equal(shiftDay("2026-12-31", 1), "2027-01-01");
    assert.equal(shiftDay("2026-03-01", -1), "2026-02-28");
  });
});

describe("greetingFor", () => {
  it("uses the hour bands 5–11, 12–16, 17–20, 21–4", () => {
    assert.equal(greetingFor(4), "Good night");
    assert.equal(greetingFor(5), "Good morning");
    assert.equal(greetingFor(11), "Good morning");
    assert.equal(greetingFor(12), "Good afternoon");
    assert.equal(greetingFor(16), "Good afternoon");
    assert.equal(greetingFor(17), "Good evening");
    assert.equal(greetingFor(20), "Good evening");
    assert.equal(greetingFor(21), "Good night");
    assert.equal(greetingFor(0), "Good night");
  });
});

describe("parseJournalDay", () => {
  it("returns a real YYYY-MM-DD day from a route param", () => {
    assert.equal(parseJournalDay("2026-12-04"), "2026-12-04");
    assert.equal(parseJournalDay("2028-02-29"), "2028-02-29");
  });
  it("returns null for malformed, impossible or missing days", () => {
    for (const raw of ["2026-02-30", "2027-02-29", "2026-1-5", "today", "", undefined]) {
      assert.equal(parseJournalDay(raw), null, String(raw));
    }
  });
});
