"use client";

import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { cn } from "@/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");
// datetime-local works in local time without a zone: "2026-12-03T14:25"
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Exact reminder time for a task. Asks for browser notification permission the first time one is set. */
export function ReminderInput({
  value,
  onChange,
  className,
}: {
  value: string | null;
  onChange: (iso: string | null) => void;
  className?: string;
}) {
  const [text, setText] = useState(toLocalInput(value));
  useEffect(() => setText(toLocalInput(value)), [value]);

  function commit(next: string) {
    const iso = next ? new Date(next).toISOString() : null;
    if (iso === (value ? new Date(value).toISOString() : null)) return;
    if (iso && typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
    onChange(iso);
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Bell className={cn("h-3.5 w-3.5 shrink-0", value ? "text-foreground" : "text-muted-foreground")} />
      <input
        type="datetime-local"
        aria-label="Remind me at"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        className={cn("min-w-0 flex-1 border-none bg-transparent p-0 text-sm font-medium outline-none", !text && "text-muted-foreground")}
      />
      {value && (
        <button
          type="button"
          aria-label="Remove reminder"
          onClick={() => {
            setText("");
            onChange(null);
          }}
          className="spotlight flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors duration-(--dur-fast) hover:border-white/20 hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
