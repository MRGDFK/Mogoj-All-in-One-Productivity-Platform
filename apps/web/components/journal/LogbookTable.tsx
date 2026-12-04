"use client";

import type { JournalListItem } from "@mogoj/shared";
import { formatJournalTitle } from "@/lib/journalDay";
import { cn } from "@/lib/utils";

const COLS = "grid grid-cols-[6.5rem_minmax(0,1fr)_3.5rem] gap-4 md:grid-cols-[7rem_minmax(0,1fr)_minmax(0,14rem)_4rem]";

/** Notion-style list of journal days. Rows open the entry sheet. */
export function LogbookTable({
  rows,
  total,
  query,
  onOpen,
}: {
  rows: JournalListItem[];
  total: number;
  query: string;
  onOpen: (day: string) => void;
}) {
  return (
    <section className="glass overflow-hidden rounded-2xl">
      <div className={cn(COLS, "border-b border-white/10 px-4 py-2.5 text-xs text-muted-foreground")}>
        <span>Date</span>
        <span>Preview</span>
        <span className="hidden md:block">Highlight</span>
        <span className="text-right">Words</span>
      </div>

      {rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">No entries match &ldquo;{query.trim()}&rdquo;.</p>
      ) : (
        <ul className="p-1">
          {rows.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => onOpen(e.day)}
                className={cn(
                  COLS,
                  "list-row spotlight w-full items-center rounded-lg px-3 py-2.5 text-left text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring",
                )}
              >
                <span className="font-mono text-xs tabular-nums">{formatJournalTitle(e.day)}</span>
                <span className={cn("truncate", !e.preview && "text-muted-foreground")}>{e.preview || "Empty"}</span>
                <span className="hidden truncate text-muted-foreground md:block">{e.highlight ?? ""}</span>
                <span className="text-right font-mono text-xs tabular-nums text-muted-foreground">{e.wordCount}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="border-t border-white/10 px-4 py-2.5 font-mono text-xs tabular-nums text-muted-foreground">
        {query.trim() ? `${rows.length} of ${total}` : total} {total === 1 ? "entry" : "entries"}
      </div>
    </section>
  );
}
