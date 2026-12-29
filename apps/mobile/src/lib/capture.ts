const append = (current: string, heard: string) => (current.trim() ? `${current.trimEnd()} ${heard}` : heard);

/** Full-page capture (one text box): dictated words continue whatever is already typed. */
export function appendHeard(text: string, heard: string): string {
  const words = heard.trim();
  return words ? append(text, words) : text;
}

/** Dictated text fills the title first, then the description (web Quick Capture's dictation rule). */
export function fillFromDictation(
  fields: { title: string; description: string },
  heard: string,
): { title: string; description: string } {
  const text = heard.trim();
  if (!text) return fields;
  return fields.title.trim()
    ? { title: fields.title, description: append(fields.description, text) }
    : { title: append(fields.title, text), description: fields.description };
}

/** Menu matches: names containing the query, those that start with it first. */
export function matchNames<T extends { name: string }>(items: T[], query: string, max: number): T[] {
  const q = query.trimEnd().toLowerCase();
  const at = (i: T) => i.name.toLowerCase().indexOf(q);
  return items
    .filter((i) => at(i) >= 0)
    .sort((a, b) => Number(at(a) > 0) - Number(at(b) > 0))
    .slice(0, max);
}
