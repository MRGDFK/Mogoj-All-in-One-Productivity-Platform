"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { SECTION_MAX_LENGTH, normalizeSection } from "@mogoj/shared";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/shared/Popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/shared/Command";
import { cn } from "@/lib/utils";

/** Pick an existing section, create one by typing, or clear it. */
export function SectionCombobox({
  id,
  value,
  sections,
  onChange,
}: {
  id?: string;
  value: string | null;
  sections: string[];
  onChange: (section: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const typed = normalizeSection(query)?.slice(0, SECTION_MAX_LENGTH) ?? null;
  // Sections group case-insensitively, so "work" picks the existing "Work" instead of creating a twin.
  const existing = typed ? sections.find((s) => s.toLowerCase() === typed.toLowerCase()) : undefined;

  function choose(section: string | null) {
    onChange(section);
    setQuery("");
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          className="spotlight flex h-9 w-full items-center justify-between rounded-md border border-white/10 bg-white/[0.03] px-3 text-sm transition-colors duration-(--dur-fast) ease-soft hover:bg-white/[0.05]"
        >
          <span className={cn("truncate", !value && "text-muted-foreground")}>{value ?? "No section"}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-56 p-1">
        <Command>
          <CommandInput value={query} onValueChange={setQuery} placeholder="Search or create a section…" />
          <CommandList>
            <CommandEmpty>No sections yet</CommandEmpty>
            <CommandGroup>
              <CommandItem value="__none" onSelect={() => choose(null)}>
                <Check className={cn("h-3.5 w-3.5", value ? "opacity-0" : "opacity-100")} aria-hidden />
                No section
              </CommandItem>
              {sections.map((section) => (
                <CommandItem key={section} value={section} onSelect={() => choose(section)}>
                  <Check className={cn("h-3.5 w-3.5", value?.toLowerCase() === section.toLowerCase() ? "opacity-100" : "opacity-0")} aria-hidden />
                  {section}
                </CommandItem>
              ))}
              {typed && !existing && (
                <CommandItem value={`__create ${typed}`} onSelect={() => choose(typed)}>
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  Create &lsquo;{typed}&rsquo;
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
