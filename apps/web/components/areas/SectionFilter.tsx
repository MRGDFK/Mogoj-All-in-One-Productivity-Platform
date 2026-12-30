"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shared/Select";

const ALL = "__all";

/** "All sections" / one section. Hidden until at least one area has a section. */
export function SectionFilter({
  sections,
  value,
  onChange,
}: {
  sections: string[];
  value: string | null;
  onChange: (section: string | null) => void;
}) {
  if (sections.length === 0) return null;
  // A link to a section that no longer exists still shows its name rather than a blank trigger.
  const options = value && !sections.some((s) => s.toLowerCase() === value.toLowerCase()) ? [...sections, value] : sections;
  return (
    <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? null : v)}>
      <SelectTrigger aria-label="Filter by section" className="spotlight w-40 px-3 max-lg:h-11 max-lg:rounded-xl font-medium">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>All sections</SelectItem>
        {options.map((section) => (
          <SelectItem key={section} value={section}>
            {section}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
