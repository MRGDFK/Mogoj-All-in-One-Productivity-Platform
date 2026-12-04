import type { SaveStatus } from "@/hooks/useJournal";
import { cn } from "@/lib/utils";

const LABEL: Record<SaveStatus, string> = {
  idle: "",
  saving: "Saving…",
  saved: "Saved",
  error: "Couldn't save — retrying",
};

export function SaveStatusLabel({ status, className }: { status: SaveStatus; className?: string }) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn("text-xs text-muted-foreground", status === "error" && "text-red-400", className)}
    >
      {LABEL[status]}
    </span>
  );
}
