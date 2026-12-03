import { z } from "zod";

// Size caps count JSON characters (not bytes) so the check runs the same in Node, browsers and
// React Native. Documents store image URLs, never inline image data, so these leave a lot of room.
export const DOCUMENT_LIMITS = {
  /** Task descriptions, notes and inbox bodies. */
  short: 128 * 1024,
  /** Resource pages: the long-form, "Notion-style" documents. */
  long: 512 * 1024,
  /** Object/array nesting; real editor output stays far below this. */
  depth: 64,
} as const;

export const PREFERENCES_MAX_CHARS = 16 * 1024;

export function jsonDepth(value: unknown): number {
  let max = 0;
  const stack: Array<[unknown, number]> = [[value, 0]];
  while (stack.length) {
    const [node, depth] = stack.pop()!;
    if (node === null || typeof node !== "object") continue;
    max = Math.max(max, depth + 1);
    for (const child of Object.values(node)) stack.push([child, depth + 1]);
  }
  return max;
}

/** A TipTap document capped at `maxChars` of JSON and DOCUMENT_LIMITS.depth levels of nesting. */
export function boundedDocSchema(maxChars: number) {
  return z
    .object({
      type: z.literal("doc"),
      content: z.array(z.unknown()).optional(),
    })
    .passthrough()
    .superRefine((doc, ctx) => {
      if (JSON.stringify(doc).length > maxChars) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Document is too large (max ${maxChars / 1024} KB)` });
      } else if (jsonDepth(doc) > DOCUMENT_LIMITS.depth) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Document is nested too deeply" });
      }
    });
}
