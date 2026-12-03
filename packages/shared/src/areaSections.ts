/** Areas group under optional, user-typed sections ("Work", "Life"). No hierarchy: tasks and projects still attach to areas. */
export const SECTION_MAX_LENGTH = 40;
export const OTHER_SECTION_LABEL = "Other";

/** Trimmed section name, or null for blank/missing. */
export function normalizeSection(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export interface AreaSectionGroup<T> {
  /** Lower-cased section name; null for the unsectioned group. */
  key: string | null;
  /** Header text; null when no area has a section (render no header at all). */
  label: string | null;
  areas: T[];
}

/**
 * Groups areas for display. Sections match case-insensitively and take the spelling of their
 * lowest-order area; they sort by that lowest order (ties alphabetically). Unsectioned areas
 * come last under "Other", and if nothing has a section there is a single headerless group.
 */
export function groupAreasBySection<T extends { section: string | null; order: number }>(
  areas: T[],
): AreaSectionGroup<T>[] {
  if (areas.every((a) => !normalizeSection(a.section))) return [{ key: null, label: null, areas }];

  const sections = new Map<string, { label: string; minOrder: number; areas: T[] }>();
  const other: T[] = [];
  for (const area of [...areas].sort((a, b) => a.order - b.order)) {
    const name = normalizeSection(area.section);
    if (!name) {
      other.push(area);
      continue;
    }
    const key = name.toLowerCase();
    const group = sections.get(key) ?? { label: name, minOrder: area.order, areas: [] };
    group.areas.push(area);
    sections.set(key, group);
  }

  const groups: AreaSectionGroup<T>[] = [...sections.entries()]
    .sort(([, a], [, b]) => a.minOrder - b.minOrder || a.label.localeCompare(b.label))
    .map(([key, g]) => ({ key, label: g.label, areas: g.areas }));
  if (other.length) groups.push({ key: null, label: OTHER_SECTION_LABEL, areas: other });
  return groups;
}

/** Distinct section names in display order (derived from the areas list; no extra endpoint). */
export function sectionNames(areas: Array<{ section: string | null; order: number }>): string[] {
  return groupAreasBySection(areas).flatMap((g) => (g.key === null || g.label === null ? [] : [g.label]));
}
