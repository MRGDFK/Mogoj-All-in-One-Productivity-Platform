import { docPlainText, type UpsertJournalInput } from "@mogoj/shared";

export type JournalWrite = { action: "skip" } | { action: "write"; plainText?: string };

/**
 * Whether an autosave should touch the database. An empty save for a day with no row is skipped,
 * so an untouched day never creates one; an existing row is always written (clearing keeps it).
 */
export function decideJournalWrite(exists: boolean, input: UpsertJournalInput): JournalWrite {
  const plainText = input.content !== undefined ? docPlainText(input.content).trim() : undefined;
  if (!exists && !plainText && !input.highlight?.trim()) return { action: "skip" };
  return plainText === undefined ? { action: "write" } : { action: "write", plainText };
}
