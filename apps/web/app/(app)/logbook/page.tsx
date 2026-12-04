"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Search } from "lucide-react";
import { useJournalList } from "@/hooks/useJournal";
import { PageHeader } from "@/components/shared/PageHeader";
import { Loader } from "@/components/shared/Loader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Input } from "@/components/shared/Input";
import { LogbookTable } from "@/components/journal/LogbookTable";
import { JournalEntrySheet } from "@/components/journal/JournalEntrySheet";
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

  return (
    <div>
      <PageHeader
        title="Logbook"
        description="Every day you wrote, newest first."
        actions={
          entries?.length ? (
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search entries"
                aria-label="Search entries"
                className="w-56 pl-8"
              />
            </div>
          ) : undefined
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
        <LogbookTable rows={rows} total={entries.length} query={query} onOpen={setOpenDay} />
      )}

      <JournalEntrySheet day={openDay} onClose={() => setOpenDay(null)} />
    </div>
  );
}
