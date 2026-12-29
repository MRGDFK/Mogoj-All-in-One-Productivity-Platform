import { recurrenceLabel, type CaptureDateValue, type CaptureToken } from "@mogoj/shared";
import { dayKey, localDayKey } from "./deadline";

const append = (current: string, heard: string) => (current.trim() ? `${current.trimEnd()} ${heard}` : heard);

/** Dictated text fills the title first, then the description (web Quick Capture's dictation rule). */
export function fillFromDictation(
  fields: { title: string; description: string },
  heard: string,
): { title: string; description: string } {
  const text = heard.trim();
  if (!text) return fields;
  return fields.title.trim()
    ? { title: fields.title, description: append(fields.description, text) }
    : { title: append(fields.title, text), description: fields.description };
}

/** Menu matches: names containing the query, those that start with it first. */
export function matchNames<T extends { name: string }>(items: T[], query: string, max: number): T[] {
  const q = query.trimEnd().toLowerCase();
  const at = (i: T) => i.name.toLowerCase().indexOf(q);
  return items
    .filter((i) => at(i) >= 0)
    .sort((a, b) => Number(at(a) > 0) - Number(at(b) > 0))
    .slice(0, max);
}

export interface TextPart {
  text: string;
  /** Missing for plain text */
  kind?: "date" | "priority" | "place";
  value?: string;
}

/** The text cut into plain and highlighted parts. A date and the time right next to it read as one highlight. */
export function highlightParts(text: string, tokens: CaptureToken[]): TextPart[] {
  const out: TextPart[] = [];
  let from = 0;
  for (const t of tokens) {
    const kind = t.kind === "priority" ? "priority" : t.kind === "date" || t.kind === "time" ? "date" : "place";
    const between = text.slice(from, t.start);
    const last = out.at(-1);
    if (kind === "date" && last?.kind === "date" && !between.trim()) {
      last.text += between + text.slice(t.start, t.end);
    } else {
      if (between) out.push({ text: between });
      out.push({ text: text.slice(t.start, t.end), kind, value: t.value });
    }
    from = t.end;
  }
  if (from < text.length) out.push({ text: text.slice(from) });
  return out;
}

/** "Today, 4:00 PM", "Tomorrow", "Sun, Jan 3 · Weekly": short enough for the capture toolbar. */
export function dateLabel(value: CaptureDateValue | null, now: Date): string | null {
  if (!value) return null;
  const at = value.remindAt ? new Date(value.remindAt) : null;
  const key = value.dueDate ? dayKey(value.dueDate) : at && localDayKey(at);
  if (!key) return null;
  const [y, m, d] = key.split("-").map(Number) as [number, number, number];
  const tomorrow = localDayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const day =
    key === localDayKey(now)
      ? "Today"
      : key === tomorrow
        ? "Tomorrow"
        : new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const time = at && localDayKey(at) === key ? `, ${at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : "";
  return `${day}${time}${value.recurrence ? ` · ${recurrenceLabel(value.recurrence)}` : ""}`;
}
