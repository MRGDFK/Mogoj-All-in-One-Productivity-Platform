import type { InboxType, TipTapDocument } from "@mogoj/shared";

const TITLE_MAX = 300; // createInboxItemSchema limit

export interface Capture {
  title: string;
  type: InboxType;
  body?: TipTapDocument;
}

const append = (current: string, heard: string) => (current.trim() ? `${current.trimEnd()} ${heard}` : heard);

/** Full-page capture (one text box): dictated words continue whatever is already typed. */
export function appendHeard(text: string, heard: string): string {
  const words = heard.trim();
  return words ? append(text, words) : text;
}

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

const paragraphs = (lines: string[]): TipTapDocument => ({
  type: "doc",
  content: lines.map((text) => ({ type: "paragraph", content: [{ type: "text", text }] })),
});

/**
 * Quick Capture text → inbox item, same rules as the web (apps/web/lib/inboxCapture.ts): the first
 * non-empty line is the title, the other non-empty lines become body paragraphs. A first line over
 * the title limit is kept whole in the body.
 */
export function buildCapture(text: string, type: InboxType): Capture | null {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const [first, ...rest] = lines;
  if (!first) return null;
  const bodyLines = first.length > TITLE_MAX ? [first, ...rest] : rest;
  return { title: first.slice(0, TITLE_MAX), type, ...(bodyLines.length > 0 && { body: paragraphs(bodyLines) }) };
}
