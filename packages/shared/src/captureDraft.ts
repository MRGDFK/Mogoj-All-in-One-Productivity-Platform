import {
  captureDateValue,
  diffEdit,
  menuTrigger,
  parseCapture,
  shiftRanges,
  type CaptureDateValue,
  type CaptureToken,
  type EntityToken,
  type MenuTrigger,
  type TextRange,
} from "./capture";
import type { InboxType, Priority } from "./constants/enums";
import type { CreateInboxItemInput } from "./schemas/inbox.schema";
import { buildInboxCapture } from "./inboxCapture";

// Quick Capture state. Typed text and the controls edit the same values: text always wins over the
// stored date, and changing a control removes the matching text, so the latest change is what counts.

interface PickedEntity extends EntityToken {
  /** Projects: the area they belong to */
  areaId?: string;
}

export interface CaptureDraft {
  text: string;
  entities: PickedEntity[];
  dismissed: TextRange[];
  /** Set with the date picker */
  date: CaptureDateValue | null;
}

export const EMPTY_DRAFT: CaptureDraft = { text: "", entities: [], dismissed: [], date: null };

export type CaptureChoice =
  | { kind: "priority"; id: Priority; name: string }
  | { kind: "project"; id: string; name: string; areaId: string }
  | { kind: "area"; id: string; name: string };

/** The first line with text on it: the title, and the only part that is read for tokens. */
function titleLine(text: string): TextRange {
  const start = text.length - text.trimStart().length;
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const newline = text.indexOf("\n", start);
  return { start: lineStart, end: newline < 0 ? text.length : newline };
}

const move = <T extends TextRange>(ranges: T[], by: number) => ranges.map((r) => ({ ...r, start: r.start + by, end: r.end + by }));

export function readDraft(d: CaptureDraft, now: Date) {
  const line = titleLine(d.text);
  const parsed = parseCapture(d.text.slice(line.start, line.end), now, {
    entities: move(d.entities, -line.start),
    dismissed: move(d.dismissed, -line.start),
    baseDay: d.date?.dueDate?.slice(0, 10),
  });
  const tokens = move(parsed.tokens, line.start);
  const entity = (kind: "project" | "area") => {
    const id = tokens.find((t) => t.kind === kind)?.value;
    return d.entities.find((e) => e.kind === kind && e.id === id) ?? null;
  };
  const project = entity("project");
  return {
    tokens,
    title: parsed.title,
    body: d.text.slice(line.end),
    priority: parsed.priority,
    timePast: parsed.timePast,
    date: captureDateValue(parsed, d.date),
    project,
    areaId: project?.areaId ?? entity("area")?.id ?? null,
  };
}
export type ReadDraft = ReturnType<typeof readDraft>;

export function typeText(d: CaptureDraft, text: string): CaptureDraft {
  const edit = diffEdit(d.text, text);
  return { ...d, text, entities: shiftRanges(d.entities, edit), dismissed: shiftRanges(d.dismissed, edit) };
}

/** Removes a token's text along with one neighbouring space. */
function removeText(d: CaptureDraft, { start, end }: TextRange): CaptureDraft {
  const from = d.text[end] !== " " && d.text[start - 1] === " " ? start - 1 : start;
  const to = d.text[end] === " " ? end + 1 : end;
  const edit = { start: from, end: to, inserted: 0 };
  return {
    ...d,
    text: d.text.slice(0, from) + d.text.slice(to),
    entities: shiftRanges(d.entities, edit),
    dismissed: shiftRanges(d.dismissed, edit),
  };
}

/** Turns a highlight back into plain text. */
export function dismissToken(d: CaptureDraft, { kind, value, start, end }: CaptureToken): CaptureDraft {
  return {
    ...d,
    entities: d.entities.filter((e) => !(e.kind === kind && e.id === value)),
    dismissed: [...d.dismissed, { start, end }],
  };
}

/** Removes the text behind these values. Anything that would take its place ("today" before "friday") stays plain. */
export function clearKinds(d: CaptureDraft, kinds: CaptureToken["kind"][], now: Date): CaptureDraft {
  const active = (x: CaptureDraft) => readDraft(x, now).tokens.filter((t) => kinds.includes(t.kind));
  let next = active(d).reverse().reduce<CaptureDraft>(removeText, d);
  for (let left = active(next); left.length; left = active(next)) next = dismissToken(next, left[0]!);
  return next;
}

export function setDate(d: CaptureDraft, value: CaptureDateValue | null, now: Date): CaptureDraft {
  if (JSON.stringify(value) === JSON.stringify(readDraft(d, now).date)) return d;
  const empty = !value?.dueDate && !value?.remindAt && !value?.recurrence;
  return { ...clearKinds(d, ["date", "time"], now), date: empty ? null : value };
}

/** The "!", "@" or "#" menu to show at the caret, if any. */
export function menuAt(d: CaptureDraft, caret: number, now: Date): MenuTrigger | null {
  const line = titleLine(d.text);
  const hit = menuTrigger(d.text, caret);
  if (!hit || hit.start < line.start || hit.start >= line.end) return null;
  const used = [...readDraft(d, now).tokens, ...d.dismissed];
  return used.some((r) => r.start <= hit.start && hit.start < r.end) ? null : hit;
}

/** Puts the chosen menu entry in place of what was typed. */
export function pick(d: CaptureDraft, trigger: MenuTrigger, choice: CaptureChoice): { draft: CaptureDraft; caret: number } {
  const token = trigger.char + choice.name;
  const typedEnd = trigger.start + 1 + trigger.query.length;
  const gap = /^\s/.test(d.text.slice(typedEnd)) ? "" : " ";
  const edit = { start: trigger.start, end: typedEnd, inserted: token.length + gap.length };
  let caret = trigger.start + token.length + 1;
  let draft: CaptureDraft = {
    ...d,
    text: d.text.slice(0, trigger.start) + token + gap + d.text.slice(typedEnd),
    entities: shiftRanges(d.entities, edit),
    dismissed: shiftRanges(d.dismissed, edit),
  };

  // One priority, project and area at a time, and the project must be in the area
  let replaced: TextRange[];
  if (choice.kind === "priority") {
    // The clock doesn't matter for priorities
    replaced = shiftRanges(readDraft(d, new Date(0)).tokens.filter((t) => t.kind === "priority"), edit);
  } else {
    replaced = draft.entities.filter(
      (e) => e.kind === choice.kind || (choice.kind === "project" ? e.id !== choice.areaId : e.areaId !== choice.id),
    );
    const picked: PickedEntity = {
      kind: choice.kind,
      id: choice.id,
      start: trigger.start,
      end: trigger.start + token.length,
      ...(choice.kind === "project" && { areaId: choice.areaId }),
    };
    draft = { ...draft, entities: [...draft.entities, picked] };
  }
  for (const old of [...replaced].sort((x, y) => y.start - x.start)) {
    const before = draft.text.length;
    draft = removeText(draft, old);
    if (old.start < caret) caret -= before - draft.text.length;
  }
  return { draft, caret };
}

/** What to send to the Inbox, or null when there is no title. Values nobody set are left out. */
export function captureInput(r: ReadDraft, type: InboxType, body: string = r.body): CreateInboxItemInput | null {
  const item = r.title ? buildInboxCapture(`${r.title}\n${body}`, type) : null;
  if (!item) return null;
  return {
    ...item,
    ...(r.project ? { projectId: r.project.id } : r.areaId && { areaId: r.areaId }),
    ...(r.priority && { priority: r.priority }),
    ...(r.date?.dueDate && { dueDate: new Date(r.date.dueDate) }),
    ...(r.date?.remindAt && { remindAt: new Date(r.date.remindAt) }),
    ...(r.date?.recurrence && { recurrence: r.date.recurrence }),
  };
}
