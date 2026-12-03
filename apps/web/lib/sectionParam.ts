/** `search` with `?section=` set, replaced or (for null, "All sections") removed; other params kept. */
export function withSectionParam(search: string, section: string | null): string {
  const params = new URLSearchParams(search);
  if (section) params.set("section", section);
  else params.delete("section");
  const query = params.toString();
  return query ? `?${query}` : "";
}
