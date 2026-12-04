import { z } from "zod";
import { boundedDocSchema, DOCUMENT_LIMITS } from "./document.schema";
import type { TipTapDocument } from "../types/index";

/** A real calendar day as "YYYY-MM-DD" (the client's journal day; the server never picks "today"). */
export const journalDaySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Day must be YYYY-MM-DD")
  .refine((s) => {
    const d = new Date(`${s}T00:00:00.000Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Not a real day");

export const journalDayParamSchema = z.object({ day: journalDaySchema });
export type JournalDayParam = z.infer<typeof journalDayParamSchema>;

export const upsertJournalSchema = z.object({
  content: boundedDocSchema(DOCUMENT_LIMITS.short).optional(),
  highlight: z.string().trim().max(300).nullable().optional(),
});
export type UpsertJournalInput = z.infer<typeof upsertJournalSchema>;

export interface JournalEntry {
  id: string;
  /** The journal day, "YYYY-MM-DD". */
  day: string;
  highlight: string | null;
  content: TipTapDocument | null;
  createdAt: string;
  updatedAt: string;
}

/** A Logbook row: no full content. */
export interface JournalListItem {
  id: string;
  day: string;
  highlight: string | null;
  preview: string;
  wordCount: number;
  updatedAt: string;
}
