import type { Priority } from "./constants/enums";
import type { Recurrence } from "./recurrence";
import { moveReminder, reminderAt } from "./reminders";

/**
 * Quick capture language: "Pay rent on 5 jan at 2pm !high @Home #Personal".
 * Pure text in, tokens and values out, so web and mobile can share it. One line of text at a time.
 */

export interface TextRange {
  start: number;
  end: number;
}
/** A project or area picked from the menu, tracked by id so its name can contain anything. */
export interface EntityToken extends TextRange {
  kind: "project" | "area";
  id: string;
}
export interface CaptureToken extends TextRange {
  kind: "date" | "time" | "priority" | "project" | "area";
  /** yyyy-MM-dd, HH:mm, the priority, or the entity id */
  value: string;
}
export interface ParsedCapture {
  /** In text order, never overlapping */
  tokens: CaptureToken[];
  title: string;
  /** Local calendar day, yyyy-MM-dd */
  date: string | null;
  /** Local time, HH:mm */
  time: string | null;
  /** The typed time is already over on that day, so it can't become a reminder */
  timePast: boolean;
  priority: Priority | null;
}
export interface ParseOptions {
  /** Oldest pick first: the last one of a kind wins */
  entities?: EntityToken[];
  /** Text the user turned back into plain text */
  dismissed?: TextRange[];
  /** The day a lone time belongs to, when one was already picked in the date picker */
  baseDay?: string | null;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const WEEKDAY = `(?:${WEEKDAYS.join("|")})`;
// "5 jan 2030" stays plain: years aren't supported, and dropping one would set the wrong date.
const DAY_MONTH = `(?:\\d{1,2}\\s+${MONTH}|${MONTH}\\s+\\d{1,2}|\\d{1,2}/\\d{1,2})(?!,?\\s+(?:19|20)\\d\\d\\b)`;
const DATE = `(?:on\\s+)?(?:today|tomorrow|tmr|(?:next\\s+)?${WEEKDAY}|in\\s+\\d{1,3}\\s+(?:days?|weeks?)|${DAY_MONTH})`;
const TIME = `(?:at\\s+)?(?:(?:0?[1-9]|1[0-2])(?::[0-5]\\d)?\\s*[ap]m|(?:[01]\\d|2[0-3]):[0-5]\\d)`;
const REPEAT_DAY = `(?:${WEEKDAY}s?|mon|tue|wed|thu|fri|sat|sun)`;
const REPEAT =
  `(?:${TIME}\\s+)?every\\s+(?:other\\s+|\\d+\\s+)?(?:${REPEAT_DAY}|days?|weekdays?|weekends?|weeks?|months?|years?|morning|afternoon|evening|night|${DAY_MONTH})` +
  `(?:(?:\\s*,\\s*|\\s+)(?:and\\s+)?${REPEAT_DAY})*(?:\\s+on\\s+(?:${REPEAT_DAY}|${DAY_MONTH}))?(?:\\s+${TIME})?`;

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const overlaps = (a: TextRange, b: TextRange) => a.start < b.end && b.start < a.end;

const startsWord = (text: string, i: number) => i === 0 || /[\s("'[]/.test(text[i - 1]!);
/** The word ends here: whitespace, the end, or punctuation that isn't glued to more text ("today." but not "today's"). */
const endsWord = (text: string, i: number) => /^[.,;:!?)\]"'…]*(?:\s|$)/.test(text.slice(i, i + 12));

/** Whole-word matches of `source`, left to right. */
function findAll(text: string, source: string): (TextRange & { text: string })[] {
  const re = new RegExp(source, "gi");
  const out: (TextRange & { text: string })[] = [];
  for (let hit = re.exec(text); hit; hit = re.exec(text)) {
    const range = { start: hit.index, end: hit.index + hit[0].length };
    if (startsWord(text, range.start) && endsWord(text, range.end)) out.push({ ...range, text: hit[0].toLowerCase() });
    else re.lastIndex = hit.index + 1;
  }
  return out;
}

function dayMonthKey(day: number, month: number, now: Date): string | null {
  // 8 years always include a leap day
  for (let year = now.getFullYear(); year <= now.getFullYear() + 8; year++) {
    const d = new Date(year, month, day);
    if (d.getMonth() === month && d.getDate() === day && keyOf(d) >= keyOf(now)) return keyOf(d);
  }
  return null;
}

function resolveDate(phrase: string, now: Date): string | null {
  const p = phrase.replace(/^on\s+/, "");
  const inDays = (n: number) => keyOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
  if (p === "today") return inDays(0);
  if (p === "tomorrow" || p === "tmr") return inDays(1);

  const relative = /^in\s+(\d+)\s+(day|week)/.exec(p);
  if (relative) return inDays(Number(relative[1]) * (relative[2] === "week" ? 7 : 1));

  const weekday = WEEKDAYS.findIndex((d) => p.endsWith(d));
  if (weekday >= 0) {
    // Weeks start on Monday, so "next monday" is the Monday of next week
    if (p.startsWith("next")) return inDays(7 - ((now.getDay() + 6) % 7) + ((weekday + 6) % 7));
    return inDays((weekday - now.getDay() + 7) % 7 || 7);
  }

  if (p === "24/7") return null;
  const slash = /^(\d+)\/(\d+)$/.exec(p);
  if (slash) return dayMonthKey(Number(slash[1]), Number(slash[2]) - 1, now);
  return dayMonthKey(Number(/\d+/.exec(p)![0]), MONTHS.indexOf(/[a-z]{3}/.exec(p)![0]), now);
}

function resolveTime(phrase: string): string {
  const [, h, min = "00", half] = /(\d+)(?::(\d+))?\s*([ap]m)?$/.exec(phrase)!;
  const hour = half ? (Number(h) % 12) + (half === "pm" ? 12 : 0) : Number(h);
  return `${pad(hour)}:${min}`;
}

function cleanTitle(text: string, tokens: TextRange[]): string {
  let out = "";
  let from = 0;
  for (const t of tokens) {
    out += text.slice(from, t.start);
    if (/^[.,;:!?)]/.test(text.slice(t.end))) out = out.trimEnd(); // "mum today, then" → "mum, then"
    from = t.end;
  }
  return (out + text.slice(from)).replace(/\s+/g, " ").trim();
}

export function parseCapture(text: string, now: Date, { entities = [], dismissed = [], baseDay }: ParseOptions = {}): ParsedCapture {
  const tokens: CaptureToken[] = [];
  const blocked: TextRange[] = [...dismissed];
  const free = (r: TextRange) => !blocked.some((b) => overlaps(b, r));
  const take = (token: CaptureToken | undefined) => {
    if (!token) return null;
    tokens.push(token);
    blocked.push(token);
    return token.value;
  };

  for (const kind of ["project", "area"] as const) {
    const e = entities
      .filter((x) => x.kind === kind && free(x) && (x.start === 0 || /\s/.test(text[x.start - 1]!)) && endsWord(text, x.end))
      .at(-1);
    if (e) take({ kind, start: e.start, end: e.end, value: e.id });
  }
  blocked.push(...findAll(text, REPEAT));

  const priority = take(
    findAll(text, "!(?:low|medium|high|critical)")
      .filter((r) => free(r) && (r.start === 0 || /\s/.test(text[r.start - 1]!)))
      .map((r) => ({ kind: "priority" as const, start: r.start, end: r.end, value: r.text.slice(1) }))
      .at(-1),
  ) as Priority | null;

  // Times first: in "jan 5 pm" the 5 belongs to the time
  const time = take(
    findAll(text, TIME)
      .filter(free)
      .map((r) => ({ kind: "time" as const, start: r.start, end: r.end, value: resolveTime(r.text) }))
      .at(-1),
  );
  const typedDate = take(
    findAll(text, DATE)
      .filter(free)
      .flatMap((r) => {
        const value = resolveDate(r.text, now);
        return value ? [{ kind: "date" as const, start: r.start, end: r.end, value }] : [];
      })
      .at(-1),
  );

  const ahead = (day: string) => time !== null && reminderAt(day, "onDay", time) > now;
  const today = keyOf(now);
  const tomorrow = keyOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const date = typedDate ?? (time ? (baseDay ?? (ahead(today) ? today : tomorrow)) : null);

  tokens.sort((a, b) => a.start - b.start);
  return {
    tokens,
    title: cleanTitle(text, tokens),
    date,
    time,
    timePast: Boolean(date && time && !ahead(date)),
    priority,
  };
}

/** The value the date picker reads and writes, and the format tasks are stored in. */
export interface CaptureDateValue {
  dueDate: string | null;
  remindAt: string | null;
  recurrence: Recurrence | null;
}

/**
 * Parsed date and time as a date picker value. With `base` (set in the picker) typed text only changes
 * its own part: a typed day carries the reminder along, a typed time keeps the day, repeat stays.
 */
export function captureDateValue(
  { date, time, timePast }: Pick<ParsedCapture, "date" | "time" | "timePast">,
  base: CaptureDateValue | null = null,
): CaptureDateValue | null {
  if (!date) return base;
  let remindAt = base ? moveReminder(base.dueDate?.slice(0, 10) ?? null, date, base.remindAt) : null;
  if (time) remindAt = timePast ? null : reminderAt(date, "onDay", time).toISOString();
  return { dueDate: `${date}T12:00:00.000Z`, remindAt, recurrence: base?.recurrence ?? null };
}

/** Text between `start` and `end` was replaced by `inserted` characters. */
export interface TextEdit extends TextRange {
  inserted: number;
}

/** The single edit that turns `prev` into `next`. */
export function diffEdit(prev: string, next: string): TextEdit {
  const max = Math.min(prev.length, next.length);
  let start = 0;
  while (start < max && prev[start] === next[start]) start++;
  let tail = 0;
  while (tail < max - start && prev[prev.length - 1 - tail] === next[next.length - 1 - tail]) tail++;
  return { start, end: prev.length - tail, inserted: next.length - tail - start };
}

/** Ranges after an edit: later ones move along, ones the edit reached into are dropped. */
export function shiftRanges<T extends TextRange>(ranges: T[], edit: TextEdit): T[] {
  const delta = edit.inserted - (edit.end - edit.start);
  return ranges.flatMap((r) => {
    if (edit.end <= r.start) return [{ ...r, start: r.start + delta, end: r.end + delta }];
    return edit.start >= r.end ? [r] : [];
  });
}

export interface MenuTrigger {
  char: "!" | "@" | "#";
  start: number;
  query: string;
}

/** The "!", "@" or "#" being typed at the caret. Names may contain spaces, priorities don't. */
export function menuTrigger(text: string, caret: number): MenuTrigger | null {
  const hit = /(?:^|\s)(?:(!)(\S*)|([@#])((?:[^\s!@#][^\n!@#]*)?))$/.exec(text.slice(0, caret));
  if (!hit) return null;
  const query = hit[2] ?? hit[4] ?? "";
  return { char: (hit[1] ?? hit[3]) as MenuTrigger["char"], start: caret - query.length - 1, query };
}
