// My Day logic for the phone. Mirrors apps/web/lib/journalDay.ts (copied, as with deadline.ts).
import type { TipTapDocument } from "@mogoj/shared";
import { localDayKey } from "./deadline";

/** Hours before this still belong to the previous journal day (writing at 1 AM is "tonight"). */
const CUTOFF_HOUR = 4;

export function getJournalDay(now: Date): string {
  const back = now.getHours() < CUTOFF_HOUR ? 1 : 0;
  return localDayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back));
}

export function shiftDay(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

export function greetingFor(hour: number): string {
  if (hour >= 5 && hour <= 11) return "Good morning";
  if (hour >= 12 && hour <= 16) return "Good afternoon";
  if (hour >= 17 && hour <= 20) return "Good evening";
  return "Good night";
}

type Node = { type?: string; text?: string; marks?: unknown[]; content?: Node[] };

/**
 * The journal as plain text, or null when it holds formatting (lists, bold, headings…) a plain
 * text box would flatten on save. Those entries stay read-only here and are edited on the web.
 */
export function docToText(doc: TipTapDocument | null): string | null {
  if (!doc) return "";
  const blocks = (doc as Node).content ?? [];
  const lines: string[] = [];
  for (const b of blocks) {
    if (b.type !== "paragraph") return null;
    let line = "";
    for (const n of b.content ?? []) {
      if (n.type !== "text" || n.marks?.length) return null;
      line += n.text ?? "";
    }
    lines.push(line);
  }
  return lines.join("\n");
}

export function textToDoc(text: string): TipTapDocument {
  return {
    type: "doc",
    content: text.split("\n").map((line) => (line ? { type: "paragraph", content: [{ type: "text", text: line }] } : { type: "paragraph" })),
  } as TipTapDocument;
}
