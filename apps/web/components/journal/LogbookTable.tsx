"use client";

import type { JournalListItem } from "@mogoj/shared";
import { PanelSearch } from "@/components/shared/PanelSearch";
import { formatJournalTitle } from "@/lib/journalDay";
import { cn } from "@/lib/utils";

// Phones: date and word count on one line, what was written under them
const COLS =
  "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 sm:grid-cols-[6.5rem_minmax(0,1fr)_3.5rem] md:grid-cols-[7rem_minmax(0,1fr)_minmax(0,14rem)_4rem]";

/** Notion-style list of journal days. Rows open the entry sheet. */
export function LogbookTable({
  rows,
  total,
  query,
  onQuery,
  onOpen,
}: {
  rows: JournalListItem[];
  total: number;
  query: string;
  onQuery: (query: string) => void;
  onOpen: (day: string) => void;
}) {
  return (
    <section className="glass overflow-hidden rounded-xl">
      <PanelSearch
        value={query}
        onChange={onQuery}
        label="Search entries"
        note={query.trim() ? `${rows.length} of ${total}` : undefined}
      />
      <div className={cn(COLS, "px-5 pb-1 pt-2.5 text-xs text-muted-foreground max-sm:hidden")}>
        <span>Date</span>
        <span>Preview</span>
        <span className="hidden md:block">Highlight</span>
        <span className="text-right">Words</span>
      </div>

      {rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">No entries match &ldquo;{query.trim()}&rdquo;.</p>
      ) : (
        <ul className="row-lines px-2 pb-2 max-sm:pt-1.5" style={{ "--line-start": "12px" } as React.CSSProperties}>
          {rows.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => onOpen(e.day)}
                className={cn(
                  COLS,
                  "list-row spotlight min-h-10 w-full items-center rounded-lg px-3 py-1 max-sm:py-2.5 text-left text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring",
                )}
              >
                <span className="row-edge" aria-hidden />
                <span className="tabular-nums text-muted-foreground">{formatJournalTitle(e.day)}</span>
                <span className={cn("row-nudge truncate text-base max-sm:order-last max-sm:col-span-2", !e.preview && "text-muted-foreground")}>{e.preview || "Empty"}</span>
                <span className="hidden truncate text-muted-foreground md:block">{e.highlight ?? ""}</span>
                <span className="text-right text-xs tabular-nums text-muted-foreground">{e.wordCount}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
