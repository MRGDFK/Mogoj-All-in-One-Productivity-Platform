// Run: pnpm --filter @mogoj/api exec tsx --test "<abs path to this file>"
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { heatLevel, heatmapWeeks, journalStreak } from "./journalHeatmap";

describe("heatmapWeeks", () => {
  // 2026-12-04 is a Friday
  const weeks = heatmapWeeks("2026-12-04", { "2026-12-01": 120, "2026-08-17": 5 }, 16);

  it("returns N Monday-start columns of 7 days", () => {
    assert.equal(weeks.length, 16);
    assert.ok(weeks.every((w) => w.length === 7));
    assert.equal(weeks.at(-1)![0]!.day, "2026-11-30"); // Monday of today's week
    assert.equal(weeks[0]![0]!.day, "2026-08-17"); // 15 weeks earlier
  });

  it("puts today in the last column and marks later days as future", () => {
    const last = weeks.at(-1)!;
    assert.equal(last[4]!.day, "2026-12-04");
    assert.equal(last[4]!.future, false);
    assert.equal(last[5]!.future, true);
    assert.equal(last[6]!.day, "2026-12-06");
  });

  it("fills logged days with their word counts and leaves empty days undefined", () => {
    assert.equal(weeks.at(-1)![1]!.words, 120);
    assert.equal(weeks[0]![0]!.words, 5);
    assert.equal(weeks.at(-1)![0]!.words, undefined);
  });

  it("handles a week that crosses a year end", () => {
    const w = heatmapWeeks("2027-01-01", {}, 1); // a Friday
    assert.deepEqual(
      w[0]!.map((c) => c.day),
      ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"],
    );
  });

  it("starts on today when today is a Monday", () => {
    const w = heatmapWeeks("2026-11-30", {}, 2);
    assert.equal(w[1]![0]!.day, "2026-11-30");
    assert.equal(w[1]![1]!.future, true);
  });
});

describe("heatLevel", () => {
  it("maps word counts to 5 levels, 0 meaning no entry", () => {
    assert.equal(heatLevel(undefined), 0);
    assert.equal(heatLevel(0), 1); // logged (e.g. highlight only) but no words
    assert.equal(heatLevel(49), 1);
    assert.equal(heatLevel(50), 2);
    assert.equal(heatLevel(149), 2);
    assert.equal(heatLevel(150), 3);
    assert.equal(heatLevel(299), 3);
    assert.equal(heatLevel(300), 4);
  });
});

describe("journalStreak", () => {
  it("is 0 with no entries", () => {
    assert.deepEqual(journalStreak([], "2026-12-04"), { current: 0, longest: 0 });
  });
  it("counts back from today when today is logged", () => {
    assert.deepEqual(journalStreak(["2026-12-04", "2026-12-03", "2026-12-02"], "2026-12-04"), { current: 3, longest: 3 });
  });
  it("stays alive when only yesterday is logged so far", () => {
    assert.equal(journalStreak(["2026-12-03", "2026-12-02"], "2026-12-04").current, 2);
  });
  it("breaks on a missed day", () => {
    assert.equal(journalStreak(["2026-12-02", "2026-12-01"], "2026-12-04").current, 0);
  });
  it("finds the longest run anywhere, across a month end, ignoring order and duplicates", () => {
    const days = ["2026-12-04", "2026-11-29", "2026-11-30", "2026-12-01", "2026-11-30", "2026-11-28"];
    assert.deepEqual(journalStreak(days, "2026-12-04"), { current: 1, longest: 4 });
  });
});
