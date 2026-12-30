"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { useJournalList } from "@/hooks/useJournal";
import { PageHeader } from "@/components/shared/PageHeader";
import { Loader } from "@/components/shared/Loader";
import { EmptyState } from "@/components/shared/EmptyState";
import { SummaryLine } from "@/components/shared/SummaryLine";
import { LogbookTable } from "@/components/journal/LogbookTable";
import { JournalEntryModal } from "@/components/journal/JournalEntryModal";
import { formatJournalTitle } from "@/lib/journalDay";

export default function LogbookPage() {
  const { data: entries, isLoading } = useJournalList();
  const [query, setQuery] = useState("");
  const [openDay, setOpenDay] = useState<string | null>(null);

  // shortcut: client-side filter over the loaded list; move to the API if Logbook grows large.
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries ?? [];
    return (entries ?? []).filter((e) =>
      [formatJournalTitle(e.day), e.preview, e.highlight ?? ""].some((s) => s.toLowerCase().includes(q)),
    );
  }, [entries, query]);

  const words = (entries ?? []).reduce((sum, e) => sum + e.wordCount, 0);

  return (
    <div>
      <PageHeader
        title="Logbook"
        description={
          entries?.length ? (
            <SummaryLine
              parts={[
                { strong: entries.length, text: entries.length === 1 ? "day written" : "days written" },
                { strong: words.toLocaleString("en-US"), text: words === 1 ? "word" : "words" },
              ]}
            />
          ) : (
            "Every day you wrote, newest first."
          )
        }
      />

      {isLoading ? (
        <Loader label="Loading logbook…" />
      ) : !entries?.length ? (
        <EmptyState
          icon={BookOpen}
          title="No logs yet"
          description="Write today's entry on My Day."
          action={
            <Link href="/my-day" className="text-sm font-medium text-brand hover:underline">
              Go to My Day
            </Link>
          }
        />
      ) : (
        <LogbookTable rows={rows} total={entries.length} query={query} onQuery={setQuery} onOpen={setOpenDay} />
      )}

      <JournalEntryModal day={openDay} onClose={() => setOpenDay(null)} />
    </div>
  );
}
