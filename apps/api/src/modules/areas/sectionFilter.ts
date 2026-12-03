/**
 * Where-fragment for anything with an `area` relation (tasks, projects): only rows whose area is in
 * `section`, matched case-insensitively. No section means no filter, so behaviour is unchanged.
 */
export function areaSectionWhere(section: string | undefined) {
  return section ? { area: { section: { equals: section, mode: "insensitive" as const } } } : {};
}
