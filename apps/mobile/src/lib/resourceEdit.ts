// Phone editing of a resource: the draft the form holds, and the PATCH body it turns into.
import { updateResourceSchema, type Resource, type UpdateResourceInput } from "@mogoj/shared";
import { docToText, textToDoc } from "./myDay";

export interface ResourceDraft {
  title: string;
  url: string;
  /** null when the note has formatting a plain text box would flatten: shown read-only, never rewritten. */
  text: string | null;
  areaIds: string[];
  projectIds: string[];
  tags: { name: string; color: string }[];
}

export function resourceDraft(r: Resource): ResourceDraft {
  return {
    title: r.title,
    url: r.url ?? "",
    text: docToText(r.content),
    areaIds: r.areas.map((a) => a.id),
    projectIds: r.projects.map((p) => p.id),
    tags: r.tags.map((t) => ({ name: t.name, color: t.color })),
  };
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Only what changed, so saving one field never overwrites another edited elsewhere (e.g. on the web). */
export function buildResourcePatch(r: Resource, d: ResourceDraft): { input: UpdateResourceInput } | { error: string } {
  const title = d.title.trim();
  if (!title) return { error: "Give it a title" };
  const patch: UpdateResourceInput = {};
  if (title !== r.title) patch.title = title;

  const url = d.url.trim();
  if (url && !/^https?:\/\/[^\s.]+\.\S+$/i.test(url)) return { error: "Add a link (https://…)" };
  if (url !== (r.url ?? "")) patch.url = url || null;

  if (d.text !== null && d.text !== docToText(r.content)) patch.content = textToDoc(d.text);
  if (!sameSet(d.areaIds, r.areas.map((a) => a.id))) patch.areaIds = d.areaIds;
  if (!sameSet(d.projectIds, r.projects.map((p) => p.id))) patch.projectIds = d.projectIds;

  const tagKey = (t: { name: string; color: string }) => `${t.name}\u0000${t.color}`;
  const before = r.tags.map(tagKey);
  const after = d.tags.map(tagKey);
  if (!sameSet(after, before)) patch.tags = d.tags;

  return updateResourceSchema.safeParse(patch).success ? { input: patch } : { error: "Check the details and try again" };
}
