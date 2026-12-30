"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Maximize2, MoreHorizontal, Pencil, Star, Trash2 } from "lucide-react";
import { isEmptyDoc, type JournalEntry } from "@mogoj/shared";
import { useDeleteJournal, useJournalAutosave, useJournalEntry } from "@/hooks/useJournal";
import { ResourceEditor } from "@/components/resources/ResourceEditor";
import { SaveStatusLabel } from "@/components/journal/SaveStatusLabel";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Loader } from "@/components/shared/Loader";
import { Input } from "@/components/shared/Input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/shared/DropdownMenu";
import { formatJournalTitle } from "@/lib/journalDay";

const noop = () => {};

/**
 * State for one journal day shown read-first (Logbook popup and full page). Mount it in a
 * component keyed by the day: unmounting flushes any unsaved edit.
 */
export function useJournalEntryController(day: string, onDeleted: () => void) {
  const query = useJournalEntry(day);
  const autosave = useJournalAutosave(day);
  const deleteEntry = useDeleteJournal();
  const [editing, setEditingState] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const setEditing = (next: boolean) => {
    // Leaving edit mode saves now, so the reading view shows what was just written
    if (!next) void autosave.flush();
    setEditingState(next);
  };

  async function remove() {
    const entry = query.data;
    if (!entry) return;
    // Drop unsaved edits and wait out any save in flight, or the entry would come back
    autosave.cancel();
    await autosave.flush();
    await deleteEntry.mutateAsync({ id: entry.id, day });
    setConfirmOpen(false);
    onDeleted();
  }

  return { day, query, autosave, editing, setEditing, confirmOpen, setConfirmOpen, remove, deleting: deleteEntry.isPending };
}

type Controller = ReturnType<typeof useJournalEntryController>;

const ACTION =
  "flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-muted-foreground outline-none transition-colors duration-(--dur-fast) hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring";

/** Save status, Edit/Done, optional Full screen link and the Delete menu. */
export function JournalEntryActions({ c, fullScreen = false }: { c: Controller; fullScreen?: boolean }) {
  if (!c.query.data) return null;
  return (
    <>
      {c.editing && <SaveStatusLabel status={c.autosave.status} className="mr-1" />}
      <button type="button" onClick={() => c.setEditing(!c.editing)} className={ACTION}>
        {c.editing ? <Check className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
        {c.editing ? "Done" : "Edit"}
      </button>
      {fullScreen && (
        <Link href={`/logbook/${c.day}`} aria-label="Open full screen" title="Full screen" className={ACTION}>
          <Maximize2 className="h-3.5 w-3.5" />
        </Link>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Entry actions" className={ACTION}>
          <MoreHorizontal className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => c.setConfirmOpen(true)} className="gap-2 text-danger-text focus:text-danger-text">
            <Trash2 className="h-4 w-4" />
            Delete entry
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

/** Loading / missing states, then the reading view or the editing view, plus the delete confirm. */
export function JournalEntryBody({ c }: { c: Controller }) {
  const { data: entry, isLoading, isError } = c.query;
  return (
    <>
      {isLoading ? (
        <Loader label="Loading entry…" />
      ) : isError ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Couldn&apos;t load this entry.</p>
      ) : !entry ? (
        <p className="py-10 text-center text-sm text-muted-foreground">This entry no longer exists.</p>
      ) : c.editing ? (
        <JournalEditView entry={entry} autosave={c.autosave} />
      ) : (
        <JournalReader entry={entry} />
      )}
      <ConfirmDialog
        open={c.confirmOpen}
        onOpenChange={c.setConfirmOpen}
        title="Delete this entry?"
        description={`This permanently deletes your journal for ${formatJournalTitle(c.day)}.`}
        confirmLabel="Delete"
        destructive
        isLoading={c.deleting}
        onConfirm={() => void c.remove()}
      />
    </>
  );
}

/** Reading view: the highlight in bold, then the entry with its formatting, not editable. */
export function JournalReader({ entry }: { entry: JournalEntry }) {
  return (
    <article className="space-y-5">
      {entry.highlight && (
        <div
          className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]"
          aria-label="Highlight of the day"
        >
          <Star className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
          <p className="font-semibold leading-6">{entry.highlight}</p>
        </div>
      )}
      {isEmptyDoc(entry.content) ? (
        <p className="text-sm text-muted-foreground">Nothing written for this day.</p>
      ) : (
        // Keyed by updatedAt: a read-only editor ignores new content, so remount after each save
        <ResourceEditor key={entry.updatedAt} bare editable={false} content={entry.content} onChange={noop} />
      )}
    </article>
  );
}

/** Editing view: highlight field and the journal editor with its toolbar, autosaved. */
export function JournalEditView({ entry, autosave }: { entry: JournalEntry; autosave: Controller["autosave"] }) {
  const [highlight, setHighlight] = useState(entry.highlight ?? "");
  return (
    <div className="space-y-5">
      <Input
        value={highlight}
        maxLength={300}
        placeholder="Highlight of the day (optional)"
        aria-label="Highlight of the day"
        onChange={(e) => {
          setHighlight(e.target.value);
          autosave.schedule({ highlight: e.target.value.trim() || null });
        }}
        onBlur={() => void autosave.flush()}
      />
      <ResourceEditor
        bare
        content={entry.content}
        placeholder="How was your day?"
        onChange={(doc) => autosave.schedule({ content: doc })}
        onBlur={() => void autosave.flush()}
      />
    </div>
  );
}
