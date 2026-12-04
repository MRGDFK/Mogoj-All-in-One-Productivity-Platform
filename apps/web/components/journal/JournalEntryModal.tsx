"use client";

import { Modal } from "@/components/shared/Modal";
import { JournalEntryActions, JournalEntryBody, useJournalEntryController } from "@/components/journal/JournalEntryView";
import { formatJournalTitle } from "@/lib/journalDay";

/** Read-first popup for one journal day (Logbook rows, heatmap cells). */
export function JournalEntryModal({ day, onClose }: { day: string | null; onClose: () => void }) {
  return day ? <EntryDialog key={day} day={day} onClose={onClose} /> : null;
}

function EntryDialog({ day, onClose }: { day: string; onClose: () => void }) {
  const c = useJournalEntryController(day, onClose);
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={formatJournalTitle(day)}
      actions={<JournalEntryActions c={c} fullScreen />}
      className="max-w-2xl"
    >
      <div className="-mx-1 max-h-[70vh] overflow-y-auto px-1 pb-1">
        <JournalEntryBody c={c} />
      </div>
    </Modal>
  );
}
