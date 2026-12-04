import type { Prisma } from "@prisma/client";
import { countWords, journalPreview, type JournalEntry, type JournalListItem, type UpsertJournalInput } from "@mogoj/shared";
import { prisma } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import { toJsonInput } from "../../utils/prismaJson.js";
import { decideJournalWrite } from "./journalWrite.js";

// Journal saves deliberately write no ActivityLog: autosave would flood the feed and the charts.

const toDate = (day: string) => new Date(`${day}T00:00:00.000Z`);
const toDay = (d: Date) => d.toISOString().slice(0, 10);

type Row = Prisma.JournalEntryGetPayload<object>;

function toEntry({ id, day, highlight, content, createdAt, updatedAt }: Row): JournalEntry {
  return {
    id,
    day: toDay(day),
    highlight,
    content: content as JournalEntry["content"],
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}

// shortcut: returns every entry (one per day, so ~365 small rows a year); paginate if Logbook gets slow.
export async function listEntries(userId: string): Promise<JournalListItem[]> {
  const rows = await prisma.journalEntry.findMany({
    where: { userId },
    orderBy: { day: "desc" },
    select: { id: true, day: true, highlight: true, plainText: true, updatedAt: true },
  });
  return rows.map((r) => ({
    id: r.id,
    day: toDay(r.day),
    highlight: r.highlight,
    preview: journalPreview(r.plainText),
    wordCount: countWords(r.plainText),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function getEntryByDay(userId: string, day: string): Promise<JournalEntry | null> {
  const row = await prisma.journalEntry.findUnique({ where: { userId_day: { userId, day: toDate(day) } } });
  return row ? toEntry(row) : null;
}

/** Idempotent autosave. Returns null (and writes nothing) for an empty save on a day with no entry. */
export async function upsertEntry(userId: string, day: string, input: UpsertJournalInput): Promise<JournalEntry | null> {
  const where = { userId_day: { userId, day: toDate(day) } };
  const existing = await prisma.journalEntry.findUnique({ where, select: { id: true } });
  const decision = decideJournalWrite(Boolean(existing), input);
  if (decision.action === "skip") return null;

  const data = {
    ...(input.content !== undefined && { content: toJsonInput(input.content) }),
    ...(decision.plainText !== undefined && { plainText: decision.plainText }),
    ...(input.highlight !== undefined && { highlight: input.highlight || null }),
  };
  const row = await prisma.journalEntry.upsert({
    where,
    create: { userId, day: toDate(day), ...data },
    update: data,
  });
  return toEntry(row);
}

export async function deleteEntry(userId: string, id: string) {
  const { count } = await prisma.journalEntry.deleteMany({ where: { id, userId } });
  if (count === 0) throw ApiError.notFound("Journal entry not found");
}
