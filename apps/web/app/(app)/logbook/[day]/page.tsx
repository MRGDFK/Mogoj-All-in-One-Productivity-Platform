"use client";

import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { JournalEntryActions, JournalEntryBody, useJournalEntryController } from "@/components/journal/JournalEntryView";
import { formatJournalTitle, parseJournalDay } from "@/lib/journalDay";

/** Full-page view of one journal day, opened from the Logbook popup's Full screen button. */
export default function LogbookDayPage({ params }: { params: Promise<{ day: string }> }) {
  const day = parseJournalDay(use(params).day);
  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/logbook"
        className="group mb-4 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-xs text-muted-foreground outline-none transition-colors duration-(--dur-fast) hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
      >
        <ArrowLeft className="h-3 w-3 transition-transform duration-(--dur-base) ease-soft group-hover:-translate-x-0.5" />
        Logbook
      </Link>
      {day ? (
        <EntryPage key={day} day={day} />
      ) : (
        <EmptyState icon={BookOpen} title="No such day" description="That link doesn't point to a journal day." />
      )}
    </div>
  );
}

function EntryPage({ day }: { day: string }) {
  const router = useRouter();
  const c = useJournalEntryController(day, () => router.push("/logbook"));
  return (
    <article className="glass rounded-2xl px-5 py-6 sm:px-10 sm:py-9">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-medium tracking-[-0.01em]">{formatJournalTitle(day)}</h1>
        <div className="flex items-center gap-1">
          <JournalEntryActions c={c} />
        </div>
      </header>
      <JournalEntryBody c={c} />
    </article>
  );
}
