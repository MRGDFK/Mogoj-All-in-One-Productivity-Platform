"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { MoreHorizontal, Trash2, X } from "lucide-react";
import type { JournalEntry } from "@mogoj/shared";
import { useDeleteJournal, useJournalAutosave, useJournalEntry } from "@/hooks/useJournal";
import { SheetContent } from "@/components/shared/Sheet";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Loader } from "@/components/shared/Loader";
import { Input } from "@/components/shared/Input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/shared/DropdownMenu";
import { ResourceEditor } from "@/components/resources/ResourceEditor";
import { SaveStatusLabel } from "@/components/journal/SaveStatusLabel";
import { formatJournalTitle } from "@/lib/journalDay";

/** Slide-in editor for one journal day (Logbook rows, heatmap cells). */
export function JournalEntrySheet({ day, onClose }: { day: string | null; onClose: () => void }) {
  return (
    <SheetContent open={day !== null} onOpenChange={(open) => !open && onClose()}>
      {day && <SheetBody key={day} day={day} onClose={onClose} />}
    </SheetContent>
  );
}

function SheetBody({ day, onClose }: { day: string; onClose: () => void }) {
  const { data: entry, isLoading, isError } = useJournalEntry(day);
  // Lives here (keyed by day) so closing the sheet flushes the last edit
  const autosave = useJournalAutosave(day);
  const deleteEntry = useDeleteJournal();
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function handleDelete() {
    if (!entry) return;
    // Drop unsaved edits and wait out any save in flight, or the entry would come back
    autosave.cancel();
    await autosave.flush();
    await deleteEntry.mutateAsync({ id: entry.id, day });
    setConfirmOpen(false);
    onClose();
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4 border-b border-border px-6 pb-4 pt-5">
        <Dialog.Title className="font-mono text-lg font-medium">{formatJournalTitle(day)}</Dialog.Title>
        <div className="flex shrink-0 items-center gap-1">
          <SaveStatusLabel status={autosave.status} className="mr-2" />
          {entry && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Entry actions"
                className="rounded-md p-1 text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
              >
                <MoreHorizontal className="h-[18px] w-[18px]" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setConfirmOpen(true)} className="gap-2 text-red-400 focus:text-red-400">
                  <Trash2 className="h-4 w-4" />
                  Delete entry
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Dialog.Close asChild>
            <button type="button" aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
              <X className="h-[18px] w-[18px]" />
            </button>
          </Dialog.Close>
        </div>
      </div>

      {isLoading ? (
        <Loader label="Loading entry…" />
      ) : isError ? (
        <p className="px-6 py-10 text-center text-sm text-muted-foreground">Couldn&apos;t load this entry.</p>
      ) : !entry ? (
        <p className="px-6 py-10 text-center text-sm text-muted-foreground">This entry no longer exists.</p>
      ) : (
        <EntryForm entry={entry} autosave={autosave} />
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete this entry?"
        description={`This permanently deletes your journal for ${formatJournalTitle(day)}.`}
        confirmLabel="Delete"
        destructive
        isLoading={deleteEntry.isPending}
        onConfirm={handleDelete}
      />
    </>
  );
}

function EntryForm({ entry, autosave }: { entry: JournalEntry; autosave: ReturnType<typeof useJournalAutosave> }) {
  const [highlight, setHighlight] = useState(entry.highlight ?? "");
  return (
    <div className="flex-1 space-y-5 overflow-y-auto px-6 pb-6 pt-5">
      <Input
        value={highlight}
        maxLength={300}
        placeholder="Highlight of the day (optional)"
        aria-label="Highlight"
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
