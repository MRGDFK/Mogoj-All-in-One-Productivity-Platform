"use client";

import { Repeat } from "lucide-react";
import { REPEAT_PRESETS, recurrenceLabel, repeatPresetKey, ruleForPreset, type Recurrence } from "@mogoj/shared";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shared/Select";
import { cn } from "@/lib/utils";

/** Repeat choice for a task: none, a preset, or the existing custom rule; plus "count from completion". */
export function RepeatPicker({
  value,
  onChange,
  className,
}: {
  value: Recurrence | null;
  onChange: (rule: Recurrence | null) => void;
  className?: string;
}) {
  const key = repeatPresetKey(value);
  const basis = value?.basis ?? "due";
  return (
    <div className="flex flex-col gap-2">
      <Select value={key} onValueChange={(k) => k !== "custom" && onChange(ruleForPreset(k, basis))}>
        <SelectTrigger aria-label="Repeat" className={className}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Doesn&apos;t repeat</SelectItem>
          {REPEAT_PRESETS.map((p) => (
            <SelectItem key={p.key} value={p.key}>
              {p.label}
            </SelectItem>
          ))}
          {key === "custom" && value ? <SelectItem value="custom">{recurrenceLabel(value)}</SelectItem> : null}
        </SelectContent>
      </Select>
      {value ? (
        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={basis === "done"}
            onChange={(e) => onChange({ ...value, basis: e.target.checked ? "done" : "due" })}
            className="h-3.5 w-3.5 cursor-pointer"
          />
          Count from when it&apos;s done, not the due date
        </label>
      ) : null}
    </div>
  );
}

/** Small ↻ marker for cards and rows. */
export function RepeatMark({ rule, className }: { rule: Recurrence | null | undefined; className?: string }) {
  if (!rule) return null;
  const label = recurrenceLabel(rule);
  return (
    <span title={`Repeats: ${label}`} aria-label={`Repeats ${label}`} className={cn("inline-flex text-muted-foreground", className)}>
      <Repeat className="h-3 w-3" />
    </span>
  );
}
