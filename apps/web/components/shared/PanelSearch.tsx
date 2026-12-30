import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** The filter row at the top of a list panel: narrows what the panel shows, unlike the header's Search. */
export function PanelSearch({
  value,
  onChange,
  label,
  note,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  /** Small grey text at the right: how many are shown. */
  note?: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("flex h-11 items-center gap-3 border-b border-border px-5 text-muted-foreground", className)}>
      <Search className="h-4.5 w-4.5 shrink-0" strokeWidth={1.75} />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
        className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
      />
      {note && <span className="shrink-0 text-xs tabular-nums">{note}</span>}
    </label>
  );
}
