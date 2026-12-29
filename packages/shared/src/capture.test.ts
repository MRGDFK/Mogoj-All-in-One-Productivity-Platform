import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { captureDateValue, diffEdit, menuTrigger, parseCapture, shiftRanges, type EntityToken } from "./capture";

process.env.TZ = "Asia/Dhaka";

// Tuesday 29 December 2026, 10:00 local
const NOW = new Date(2026, 11, 29, 10, 0);
const parse = (text: string, now = NOW) => parseCapture(text, now);
/** [title, date, time] */
const summary = (text: string, now = NOW) => {
  const p = parse(text, now);
  return [p.title, p.date, p.time];
};
const entity = (text: string, label: string, kind: "project" | "area", id: string): EntityToken => {
  const start = text.indexOf(label);
  return { kind, id, start, end: start + label.length };
};

describe("parseCapture: the headline example", () => {
  it("reads every token in any order", () => {
    for (const text of [
      "Download Brink app Today at 2pm !high @Mogoj #Personal",
      "#Personal !high Download Brink app @Mogoj at 2pm today",
    ]) {
      const p = parseCapture(text, NOW, {
        entities: [entity(text, "@Mogoj", "project", "p1"), entity(text, "#Personal", "area", "a1")],
      });
      assert.equal(p.title, "Download Brink app");
      assert.equal(p.date, "2026-12-29");
      assert.equal(p.time, "14:00");
      assert.equal(p.priority, "high");
      assert.equal(p.timePast, false);
      assert.deepEqual(p.tokens.map((t) => t.kind).sort(), ["area", "date", "priority", "project", "time"]);
      for (const t of p.tokens) assert.ok(t.start < t.end && t.end <= text.length);
    }
  });

  it("token ranges point at the recognised text", () => {
    const text = "Call mum on 5 jan at 2:30 pm";
    const got = parse(text).tokens.map((t) => [t.kind, text.slice(t.start, t.end)]);
    assert.deepEqual(got, [["date", "on 5 jan"], ["time", "at 2:30 pm"]]);
  });
});

describe("parseCapture: dates", () => {
  const cases: [string, string][] = [
    ["today", "2026-12-29"],
    ["TODAY", "2026-12-29"],
    ["tomorrow", "2026-12-30"],
    ["tmr", "2026-12-30"],
    ["on tomorrow", "2026-12-30"],
    ["wednesday", "2026-12-30"],
    ["monday", "2027-01-04"],
    ["on Friday", "2027-01-01"],
    ["tuesday", "2027-01-05"], // today is Tuesday: never today
    ["next monday", "2027-01-04"],
    ["next tuesday", "2027-01-05"],
    ["next sunday", "2027-01-10"], // Sunday closes next week
    ["sunday", "2027-01-03"],
    ["in 3 days", "2027-01-01"],
    ["in 1 day", "2026-12-30"],
    ["in 2 weeks", "2027-01-12"],
    ["5 jan", "2027-01-05"],
    ["jan 5", "2027-01-05"],
    ["5 January", "2027-01-05"],
    ["5/1", "2027-01-05"],
    ["on 5/1", "2027-01-05"],
    ["29 dec", "2026-12-29"], // today is not past
    ["28 dec", "2027-12-28"],
    ["31/12", "2026-12-31"],
    ["5 may", "2027-05-05"],
    ["29 feb", "2028-02-29"], // the next year that has one
  ];
  for (const [phrase, date] of cases) {
    it(`"${phrase}" is ${date}`, () => assert.deepEqual(summary(`Pay rent ${phrase}`), ["Pay rent", date, null]));
  }

  it("a Monday 'next monday' is a week away, and so is plain 'monday'", () => {
    const monday = new Date(2026, 11, 28, 10, 0);
    assert.equal(parse("x next monday", monday).date, "2027-01-04");
    assert.equal(parse("x monday", monday).date, "2027-01-04");
    // From a Sunday, next week starts tomorrow
    assert.equal(parse("x next monday", new Date(2027, 0, 3, 10, 0)).date, "2027-01-04");
  });

  it("the last date wins and the others stay in the title", () => {
    assert.deepEqual(summary("Move today to friday"), ["Move today to", "2027-01-01", null]);
  });

  it("rolls over months and years", () => {
    assert.equal(parse("x tomorrow", new Date(2026, 11, 31, 9)).date, "2027-01-01");
    assert.equal(parse("x in 1 day", new Date(2027, 1, 28, 9)).date, "2027-03-01");
    assert.equal(parse("x in 3 days", new Date(2027, 3, 29, 9)).date, "2027-05-02");
  });

  it("uses the local day late at night in Dhaka, not the UTC day", () => {
    assert.equal(process.env.TZ, "Asia/Dhaka");
    const late = new Date(2026, 11, 29, 23, 50);
    assert.equal(late.toISOString().slice(0, 10), "2026-12-29");
    assert.equal(parse("x today", late).date, "2026-12-29");
    const early = new Date(2026, 11, 30, 0, 30); // still the 29th in UTC
    assert.equal(early.toISOString().slice(0, 10), "2026-12-29");
    assert.equal(parse("x today", early).date, "2026-12-30");
    assert.equal(parse("x tomorrow", early).date, "2026-12-31");
  });
});

describe("parseCapture: times", () => {
  it("reads 12h and 24h times with an optional at", () => {
    for (const [phrase, time] of [
      ["2pm", "14:00"], ["2 PM", "14:00"], ["2:30 pm", "14:30"], ["at 2:30pm", "14:30"], ["14:00", "14:00"],
      ["at 14:35", "14:35"], ["12pm", "12:00"], ["12am", "00:00"], ["09:30", "09:30"],
    ] as const) {
      assert.deepEqual(summary(`Call Rafi tomorrow ${phrase}`), ["Call Rafi", "2026-12-30", time], phrase);
    }
  });

  it("a bare or invalid number is never a time", () => {
    for (const text of ["Buy 5 eggs", "Meet at 5", "Read 1984", "Room 9:30", "Run 13pm", "Ratio 25:00", "Log 14:00:30"]) {
      assert.deepEqual(summary(text), [text, null, null]);
    }
  });

  it("time only is today when still ahead, else tomorrow", () => {
    assert.deepEqual(summary("Call 2pm"), ["Call", "2026-12-29", "14:00"]);
    assert.deepEqual(summary("Call 9am"), ["Call", "2026-12-30", "09:00"]);
    assert.deepEqual(summary("Call 10:00"), ["Call", "2026-12-30", "10:00"]); // exactly now is not ahead
  });

  it("time only lands on the day already picked in the date picker", () => {
    assert.equal(parseCapture("Call 9am", NOW, { baseDay: "2027-01-05" }).date, "2027-01-05");
  });

  it("flags a passed time today, keeping the date", () => {
    const p = parse("Call today at 9am");
    assert.deepEqual([p.date, p.time, p.timePast], ["2026-12-29", "09:00", true]);
    assert.equal(parse("Call tomorrow at 9am").timePast, false);
  });

  it("the last time wins", () => {
    assert.deepEqual(summary("Move 2pm to 4pm"), ["Move 2pm to", "2026-12-29", "16:00"]);
  });
});

describe("parseCapture: what stays plain text", () => {
  for (const text of [
    "Buy milk!", "a@b.com", "Read 1984", "sat with Rafi", "I may go", "mon sun", "Todays list", "today's list", "Mondays off",
    "every monday at 9am", "Gym every day at 9am", "Standup every monday, wednesday and friday at 14:00",
    "9am every weekday", "every 2 weeks on monday at 9am", "Open 24/7", "Pay 31/2", "Trip 5 jan 2030", "5/1/2030",
    "mail@today", "C# notes", "ping @foo", "wow!high", "!highest", "#nope",
  ]) {
    it(JSON.stringify(text), () => {
      const p = parse(text);
      assert.deepEqual([p.title, p.date, p.time, p.priority, p.tokens], [text, null, null, null, []]);
    });
  }

  it("a repeat phrase doesn't block a separate date, and 'every' alone isn't a repeat", () => {
    assert.deepEqual(summary("Read every book tomorrow"), ["Read every book", "2026-12-30", null]);
    assert.deepEqual(summary("Plan every monday tomorrow"), ["Plan every monday", "2026-12-30", null]);
  });
});

describe("parseCapture: priority, entities, title", () => {
  it("reads each priority, last wins", () => {
    for (const p of ["low", "medium", "high", "critical"]) assert.equal(parse(`x !${p.toUpperCase()}`).priority, p);
    assert.equal(parse("x !low !high").priority, "high");
    assert.equal(parse("x !low !high").title, "x !low");
  });

  it("entity names may contain spaces, and a token glued to more text is plain again", () => {
    const text = "Plan @My Big Project now";
    const e = entity(text, "@My Big Project", "project", "p1");
    assert.equal(parseCapture(text, NOW, { entities: [e] }).title, "Plan now");
    const glued = "Plan @My Big Projects";
    assert.deepEqual(parseCapture(glued, NOW, { entities: [e] }).tokens, []);
  });

  it("a date inside a picked name is not a date", () => {
    const text = "Plan @Launch monday";
    const p = parseCapture(text, NOW, { entities: [entity(text, "@Launch monday", "project", "p1")] });
    assert.deepEqual([p.title, p.date], ["Plan", null]);
  });

  it("the last picked entity of a kind wins", () => {
    const text = "x @A @B";
    const p = parseCapture(text, NOW, { entities: [entity(text, "@B", "project", "b"), entity(text, "@A", "project", "a")] });
    assert.deepEqual(p.tokens.map((t) => t.value), ["a"]);
    assert.equal(p.title, "x @B");
  });

  it("collapses whitespace and leaves no gap before punctuation", () => {
    assert.equal(parse("  Call   mum  today  about  rent ").title, "Call mum about rent");
    assert.equal(parse("Call mum today, then dad").title, "Call mum, then dad");
    assert.equal(parse("today 2pm !high").title, "");
  });

  it("skips dismissed ranges", () => {
    const p = parseCapture("Watch Today show", NOW, { dismissed: [{ start: 6, end: 11 }] });
    assert.deepEqual([p.title, p.date, p.tokens], ["Watch Today show", null, []]);
  });
});

describe("captureDateValue: the date picker's value shape", () => {
  it("date only: noon UTC, no reminder", () => {
    assert.deepEqual(captureDateValue(parse("x 5 jan")), { dueDate: "2027-01-05T12:00:00.000Z", remindAt: null, recurrence: null });
  });
  it("date and time: a reminder at that exact local time", () => {
    assert.deepEqual(captureDateValue(parse("x 5 jan 14:35")), {
      dueDate: "2027-01-05T12:00:00.000Z",
      remindAt: "2027-01-05T08:35:00.000Z", // Dhaka is UTC+6
      recurrence: null,
    });
  });
  it("a passed time sets no reminder, and no date gives null", () => {
    assert.deepEqual(captureDateValue(parse("x today 9am")), { dueDate: "2026-12-29T12:00:00.000Z", remindAt: null, recurrence: null });
    assert.equal(captureDateValue(parse("x")), null);
  });
  it("typed text changes only its own part of a value set in the picker", () => {
    const base = { dueDate: "2027-01-05T12:00:00.000Z", remindAt: "2027-01-05T03:00:00.000Z", recurrence: { freq: "weekly" as const, interval: 1 } };
    assert.equal(captureDateValue(parse("x"), base), base);
    assert.deepEqual(captureDateValue(parse("x 7 jan"), base), {
      dueDate: "2027-01-07T12:00:00.000Z", remindAt: "2027-01-07T03:00:00.000Z", recurrence: base.recurrence,
    });
    assert.deepEqual(captureDateValue(parseCapture("x 2pm", NOW, { baseDay: "2027-01-05" }), base), {
      ...base, remindAt: "2027-01-05T08:00:00.000Z",
    });
  });
});

describe("shiftRanges and diffEdit", () => {
  const r = [{ start: 5, end: 10 }];
  it("moves, keeps or drops a range", () => {
    assert.deepEqual(shiftRanges(r, { start: 0, end: 0, inserted: 3 }), [{ start: 8, end: 13 }]);
    assert.deepEqual(shiftRanges(r, { start: 1, end: 3, inserted: 0 }), [{ start: 3, end: 8 }]);
    assert.deepEqual(shiftRanges(r, { start: 5, end: 5, inserted: 1 }), [{ start: 6, end: 11 }]);
    assert.deepEqual(shiftRanges(r, { start: 10, end: 10, inserted: 4 }), r);
    assert.deepEqual(shiftRanges(r, { start: 7, end: 7, inserted: 1 }), []);
    assert.deepEqual(shiftRanges(r, { start: 9, end: 12, inserted: 0 }), []);
    assert.deepEqual(shiftRanges(r, { start: 0, end: 20, inserted: 1 }), []);
  });
  it("keeps extra fields", () => {
    assert.deepEqual(shiftRanges([{ start: 1, end: 2, id: "a" }], { start: 0, end: 0, inserted: 1 }), [{ start: 2, end: 3, id: "a" }]);
  });
  it("finds the edit between two texts", () => {
    assert.deepEqual(diffEdit("Call mum", "Call my mum"), { start: 6, end: 6, inserted: 3 });
    assert.deepEqual(diffEdit("abc", "ac"), { start: 1, end: 2, inserted: 0 });
    assert.deepEqual(diffEdit("aa", "aaa"), { start: 2, end: 2, inserted: 1 });
    assert.deepEqual(diffEdit("x", "x"), { start: 1, end: 1, inserted: 0 });
  });
});

describe("menuTrigger", () => {
  it("opens at the start or after whitespace, with the text typed so far", () => {
    assert.deepEqual(menuTrigger("@", 1), { char: "@", start: 0, query: "" });
    assert.deepEqual(menuTrigger("Plan #my ar", 11), { char: "#", start: 5, query: "my ar" });
    assert.deepEqual(menuTrigger("Plan !hi later", 8), { char: "!", start: 5, query: "hi" });
  });
  it("stays closed inside words, after a space, and on an earlier line", () => {
    assert.equal(menuTrigger("a@b", 3), null);
    assert.equal(menuTrigger("Buy milk!", 9), null);
    assert.equal(menuTrigger("Meet @ 5", 8), null);
    assert.equal(menuTrigger("wow !hi there", 13), null);
    assert.equal(menuTrigger("@a\nb", 4), null);
  });
});
