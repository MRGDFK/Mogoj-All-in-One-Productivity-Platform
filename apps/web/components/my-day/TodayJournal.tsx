"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { TipTapDocument } from "@mogoj/shared";
import { useJournalAutosave, useJournalDay, useJournalEntry } from "@/hooks/useJournal";
import { ResourceEditor } from "@/components/resources/ResourceEditor";
import { SaveStatusLabel } from "@/components/journal/SaveStatusLabel";
import { formatJournalTitle } from "@/lib/journalDay";
import { cn } from "@/lib/utils";

/** Today's journal on My Day. Rolls over to a fresh day at 4 AM local time. */
export function TodayJournal({ className }: { className?: string }) {
  const day = useJournalDay();
  const { data: entry, isLoading, isError } = useJournalEntry(day);

  return (
    <section className={cn("glass rounded-xl p-4", className)}>
      {!day || isLoading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Loading journal…</p>
      ) : isError ? (
        // Never show an empty editor when the entry failed to load: typing would overwrite it
        <p className="py-10 text-center text-sm text-muted-foreground">Couldn&apos;t load today&apos;s journal. Try reloading.</p>
      ) : (
        // Keyed by day: rollover unmounts the old day (flushing its save) and starts clean
        <JournalDay key={day} day={day} content={entry?.content ?? null} />
      )}
    </section>
  );
}

function JournalDay({ day, content }: { day: string; content: TipTapDocument | null }) {
  const { status, schedule, flush } = useJournalAutosave(day);
  return (
    <>
      <div className="mb-3 flex items-baseline gap-2">
        <h2 className="text-base font-semibold tracking-tight">Journal</h2>
        <span className="text-xs tabular-nums text-muted-foreground">{formatJournalTitle(day)}</span>
        <SaveStatusLabel status={status} className="ml-auto" />
      </div>
      <ResourceEditor
        bare
        content={content}
        placeholder="How was your day?"
        onChange={(doc) => schedule({ content: doc })}
        onBlur={() => void flush()}
      />
      <Link
        href="/logbook"
        className="group -ml-1 mt-3 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-sm text-muted-foreground outline-none transition-colors duration-(--dur-fast) hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
      >
        Open Logbook
        <ArrowRight className="h-3 w-3 transition-transform duration-(--dur-base) ease-soft group-hover:translate-x-0.5" />
      </Link>
    </>
  );
}
