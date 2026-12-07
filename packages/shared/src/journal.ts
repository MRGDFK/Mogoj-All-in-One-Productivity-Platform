// Plain-text helpers for journal entries (TipTap JSON). The API derives `plainText` with these on
// every save; previews, word counts and Logbook search all read that column.

type Node = { type?: string; text?: string; content?: unknown[] };

const isInline = (n: unknown) => {
  const type = (n as Node | null)?.type;
  return type === "text" || type === "hardBreak";
};

function walk(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const n = node as Node;
  if (n.type === "text") return n.text ?? "";
  if (n.type === "hardBreak") return "\n";
  if (!Array.isArray(n.content)) return "";
  // Inline runs join directly; blocks (paragraphs, list items, …) go on their own lines
  if (n.content.some(isInline)) return n.content.map(walk).join("");
  return n.content
    .map(walk)
    .filter((s) => s.length > 0)
    .join("\n");
}

/** The document's text, one line per block. "" for null or non-doc input. */
export function docPlainText(doc: unknown): string {
  if (!doc || typeof doc !== "object" || (doc as Node).type !== "doc") return "";
  return walk(doc);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function isEmptyDoc(doc: unknown): boolean {
  return docPlainText(doc).trim() === "";
}

/** One line of at most `max` characters, cut on a word boundary with an ellipsis. */
export function journalPreview(text: string, max = 80): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
