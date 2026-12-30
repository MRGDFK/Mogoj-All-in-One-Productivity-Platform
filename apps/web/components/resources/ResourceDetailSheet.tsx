"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Maximize2, Pencil, Trash2, X, ExternalLink, Plus } from "lucide-react";
import { toast } from "sonner";
import { isEmptyDoc, type Resource, type ResourceStatus, type TipTapDocument } from "@mogoj/shared";
import { useResource, useUpdateResource, useDeleteResource } from "@/hooks/useResources";
import { useAreas } from "@/hooks/useAreas";
import { useProjects } from "@/hooks/useProjects";
import { useTasks } from "@/hooks/useTasks";
import { useNotes, useLinkNoteToResource } from "@/hooks/useNotes";
import { useUIStore } from "@/store/useUIStore";
import { getApiErrorMessage } from "@/lib/api";
import { SheetContent } from "@/components/shared/Sheet";
import { Loader } from "@/components/shared/Loader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/shared/Button";
import { Input } from "@/components/shared/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shared/Select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/shared/Popover";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { IconPicker } from "@/components/shared/IconPicker";
import { TagPicker } from "@/components/shared/TagPicker";
import { ResourceEditor } from "@/components/resources/ResourceEditor";
import { NoteCard } from "@/components/notes/NoteCard";
import { NoteDetailSheet } from "@/components/notes/NoteDetailSheet";
import { NewNoteModal } from "@/components/notes/NewNoteModal";
import { useResources } from "@/hooks/useResources";
import { tagColorClass } from "@/lib/tagColors";
import { RESOURCE_TYPE_ICONS } from "@/lib/resourceIcons";
import { cn, formatDate } from "@/lib/utils";

const RESOURCE_ICON_COLOR = "#9499a6";

const STATUS_OPTIONS: { label: string; value: ResourceStatus }[] = [
  { label: "Open", value: "open" },
  { label: "Closed", value: "closed" },
];

export function ResourceDetailSheet() {
  const resourceDetailId = useUIStore((s) => s.resourceDetailId);
  const closeResourceDetail = useUIStore((s) => s.closeResourceDetail);
  const { data: resource, isLoading } = useResource(resourceDetailId ?? undefined);
  const updateResource = useUpdateResource(resourceDetailId ?? "");
  const deleteResource = useDeleteResource();

  return (
    <SheetContent
      open={resourceDetailId !== null}
      onOpenChange={(open) => !open && closeResourceDetail()}
      className="w-full max-w-[600px]"
    >
      {isLoading || !resource ? (
        <Loader label="Loading resource…" className="py-16" />
      ) : (
        <ResourceDetailForm
          key={resource.id}
          resource={resource}
          updateResource={updateResource}
          deleteResource={deleteResource}
          onClose={closeResourceDetail}
        />
      )}
    </SheetContent>
  );
}

interface ResourceDetailFormProps {
  resource: Resource;
  updateResource: ReturnType<typeof useUpdateResource>;
  deleteResource: ReturnType<typeof useDeleteResource>;
  onClose: () => void;
}

// Keyed by resource.id from the parent, so every resource gets a fresh
// component instance — local title state always starts from that
// resource's real data instead of relying on an effect to re-sync.
function ResourceDetailForm({ resource, updateResource, deleteResource, onClose }: ResourceDetailFormProps) {
  const [title, setTitle] = useState(resource.title);
  const [url, setUrl] = useState(resource.url ?? "");
  // Opens as a reading view, like a note; Edit reveals the full form
  const [editing, setEditing] = useState(false);
  const pendingDoc = useRef<TipTapDocument | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [linkSearch, setLinkSearch] = useState("");
  const contentSaveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const urlSaveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data: areas } = useAreas({ status: "active" });
  const { data: projects } = useProjects({});
  const { data: tasks } = useTasks({ topLevelOnly: true });
  const { data: notes } = useNotes({ resourceId: resource.id });
  const { data: allNotes } = useNotes({});
  const { data: allResources } = useResources({});
  const linkNoteToResource = useLinkNoteToResource();

  const allTags = (() => {
    const seen = new Map<string, { name: string; color: string }>();
    for (const r of allResources ?? []) {
      for (const t of r.tags) {
        if (!seen.has(t.name)) seen.set(t.name, t);
      }
    }
    return Array.from(seen.values()).sort((a, b) => a.name.localeCompare(b.name));
  })();

  function handleContentChange(doc: TipTapDocument) {
    pendingDoc.current = doc;
    if (contentSaveTimeout.current) clearTimeout(contentSaveTimeout.current);
    contentSaveTimeout.current = setTimeout(() => {
      pendingDoc.current = null;
      updateResource.mutate({ content: doc });
    }, 800);
  }

  // Done: save any text still waiting on the debounce so the reading view shows it
  function finishEditing() {
    if (contentSaveTimeout.current) clearTimeout(contentSaveTimeout.current);
    if (pendingDoc.current) updateResource.mutate({ content: pendingDoc.current });
    pendingDoc.current = null;
    setEditing(false);
  }

  function handleUrlChange(value: string) {
    setUrl(value);
    if (urlSaveTimeout.current) clearTimeout(urlSaveTimeout.current);
    urlSaveTimeout.current = setTimeout(() => {
      updateResource.mutate({ url: value.trim() || null });
    }, 800);
  }

  async function handleDelete() {
    try {
      await deleteResource.mutateAsync(resource.id);
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  }

  const TypeIcon = RESOURCE_TYPE_ICONS[resource.type];
  const typeLabel = resource.type.charAt(0).toUpperCase() + resource.type.slice(1);

  return (
    <>
      <div className="flex items-start gap-3 border-b border-white/[0.08] px-6 pb-5 pt-5">
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="flex items-center gap-2.5">
              <IconPicker
                icon={resource.icon ?? ""}
                color={RESOURCE_ICON_COLOR}
                triggerSize={32}
                fallback={TypeIcon}
                onChange={(next) => next.icon !== undefined && updateResource.mutate({ icon: next.icon || null })}
              />
              <Dialog.Title asChild>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={() => title.trim() && title !== resource.title && updateResource.mutate({ title: title.trim() })}
                  aria-label="Title"
                  className="w-full border-none bg-transparent p-0 text-xl font-medium tracking-tight outline-none"
                />
              </Dialog.Title>
            </div>
          ) : (
            <>
              <Dialog.Title className="text-balance text-2xl font-medium leading-tight tracking-[-0.02em]">{resource.title}</Dialog.Title>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                <EntityIcon icon={resource.icon ?? ""} color={RESOURCE_ICON_COLOR} size={14} fallback={TypeIcon} />
                {typeLabel}
                <span aria-hidden>·</span>
                Updated {formatDate(resource.updatedAt, "MMM d")}
              </p>
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => (editing ? finishEditing() : setEditing(true))}
            className={cn(
              "spotlight mr-1 inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium outline-none transition-colors duration-(--dur-fast) focus-visible:ring-2 focus-visible:ring-ring",
              editing
                ? "border-transparent bg-foreground text-background hover:bg-foreground/90"
                : "border-white/10 bg-white/[0.04] text-foreground hover:bg-white/[0.08]",
            )}
          >
            {editing ? <Check className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
            {editing ? "Done" : "Edit"}
          </button>
          <Link
            href={`/resources/${resource.id}`}
            onClick={onClose}
            aria-label="Open full page"
            title="Open full page"
            className="spotlight flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors duration-(--dur-fast) hover:bg-white/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Maximize2 className="h-4 w-4" />
          </Link>
          <Dialog.Close asChild>
            <button
              type="button"
              aria-label="Close"
              className="spotlight flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors duration-(--dur-fast) hover:bg-white/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-[18px] w-[18px]" />
            </button>
          </Dialog.Close>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 pb-8 pt-6">
        {!editing ? (
          <ResourceReadView key={resource.updatedAt} resource={resource} onEdit={() => setEditing(true)} />
        ) : (
          <div className="space-y-7">
            <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-3.5">
              <PropLabel>Status</PropLabel>
              <Select value={resource.status} onValueChange={(v) => updateResource.mutate({ status: v as ResourceStatus })}>
                <SelectTrigger aria-label="Status" className="h-8 w-32 px-2.5 text-xs font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <PropLabel>URL</PropLabel>
              <Input
                value={url}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder="https://…"
                aria-label="URL"
                className="h-8 text-sm"
              />

              <PropLabel>Tags</PropLabel>
              <div className="flex min-h-8 items-center">
                <TagPicker tags={resource.tags} allTags={allTags} onChange={(tags) => updateResource.mutate({ tags })} />
              </div>

              <PillMultiSelect
                label="Areas"
                options={(areas ?? []).map((a) => ({ id: a.id, label: a.name, icon: a.icon, color: a.color }))}
                selectedIds={resource.areas.map((a) => a.id)}
                onChange={(ids) => updateResource.mutate({ areaIds: ids })}
              />
              <PillMultiSelect
                label="Projects"
                options={(projects ?? []).map((p) => ({ id: p.id, label: p.name, icon: p.icon, color: p.color }))}
                selectedIds={resource.projects.map((p) => p.id)}
                onChange={(ids) => updateResource.mutate({ projectIds: ids })}
              />
              <PillMultiSelect
                label="Tasks"
                options={(tasks ?? []).map((t) => ({ id: t.id, label: t.title }))}
                selectedIds={resource.tasks.map((t) => t.id)}
                onChange={(ids) => updateResource.mutate({ taskIds: ids })}
              />
            </div>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Linked notes</h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setNewNoteOpen(true)}
                    className="h-7 rounded-md px-2.5 text-xs text-muted-foreground transition-colors duration-(--dur-fast) hover:bg-accent hover:text-foreground"
                  >
                    + New
                  </button>
                  <Popover open={linkPopoverOpen} onOpenChange={(open) => { setLinkPopoverOpen(open); setLinkSearch(""); }}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="h-7 rounded-md px-2.5 text-xs text-muted-foreground transition-colors duration-(--dur-fast) hover:bg-accent hover:text-foreground"
                      >
                        Link existing
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-56 p-1">
                      <Input
                        value={linkSearch}
                        onChange={(e) => setLinkSearch(e.target.value)}
                        placeholder="Search notes…"
                        className="h-7 border-none text-xs"
                        autoFocus
                      />
                      <div className="mt-1 max-h-48 space-y-0.5 overflow-y-auto">
                        {(allNotes ?? [])
                          .filter((n) => n.resourceId !== resource.id)
                          .filter((n) => n.title.toLowerCase().includes(linkSearch.toLowerCase()))
                          .map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={async () => {
                                try {
                                  await linkNoteToResource.mutateAsync({ noteId: n.id, resourceId: resource.id });
                                  setLinkPopoverOpen(false);
                                  toast.success("Note linked");
                                } catch (err) {
                                  toast.error(getApiErrorMessage(err));
                                }
                              }}
                              className="flex w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left text-sm hover:bg-accent"
                            >
                              <span className="truncate text-xs">{n.title}</span>
                            </button>
                          ))}
                        {(allNotes ?? []).filter((n) => n.resourceId !== resource.id && n.title.toLowerCase().includes(linkSearch.toLowerCase())).length === 0 && (
                          <p className="px-1.5 py-1 text-xs text-muted-foreground">No notes to link</p>
                        )}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
              {notes && notes.length > 0 ? (
                <div className="grid gap-2">
                  {notes.map((note) => (
                    <NoteCard key={note.id} note={note} onClick={() => setActiveNoteId(note.id)} />
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-white/10 px-4 py-3 text-xs text-muted-foreground">No linked notes yet.</p>
              )}
            </section>

            <ResourceEditor content={resource.content} onChange={handleContentChange} />

            <div className="border-t border-white/[0.08] pt-4">
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setConfirmOpen(true)}
                disabled={deleteResource.isPending}
              >
                <Trash2 className="h-4 w-4" />
                Delete resource
              </Button>
            </div>
          </div>
        )}
      </div>

      <NoteDetailSheet noteId={activeNoteId} onOpenChange={(open) => !open && setActiveNoteId(null)} />

      <NewNoteModal
        open={newNoteOpen}
        onOpenChange={setNewNoteOpen}
        resourceId={resource.id}
        onCreated={(note) => setActiveNoteId(note.id)}
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete this resource?"
        description="This permanently deletes the resource."
        confirmLabel="Delete"
        destructive
        isLoading={deleteResource.isPending}
        onConfirm={handleDelete}
      />
    </>
  );
}

const CHIP =
  "inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-xs text-foreground/85";

function PropLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-xs leading-8 text-muted-foreground">{children}</span>;
}

/** The resource as a reader sees it: link, then where it lives, then the text. */
function ResourceReadView({ resource, onEdit }: { resource: Resource; onEdit: () => void }) {
  const hasChips = resource.areas.length + resource.projects.length + resource.tasks.length + resource.tags.length > 0;
  const empty = isEmptyDoc(resource.content);
  return (
    <div className="space-y-5">
      {resource.url && (
        <a
          href={resource.url}
          target="_blank"
          rel="noopener noreferrer"
          className="spotlight flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-brand outline-none transition-colors duration-(--dur-fast) hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          <span className="truncate">{resource.url.replace(/^https?:\/\//, "")}</span>
        </a>
      )}
      {hasChips && (
        <div className="flex flex-wrap gap-1.5">
          {resource.areas.map((a) => (
            <span key={a.id} className={CHIP}>
              <EntityIcon icon={a.icon} color={a.color} size={12} />
              {a.name}
            </span>
          ))}
          {resource.projects.map((p) => (
            <span key={p.id} className={CHIP}>
              <EntityIcon icon={p.icon} color={p.color} size={12} />
              {p.name}
            </span>
          ))}
          {resource.tasks.map((t) => (
            <span key={t.id} className={CHIP}>
              <span className="truncate">{t.title}</span>
            </span>
          ))}
          {resource.tags.map((t) => (
            <span key={t.id} className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium", tagColorClass(t.color))}>
              #{t.name}
            </span>
          ))}
        </div>
      )}
      {empty ? (
        <button
          type="button"
          onClick={onEdit}
          className="spotlight w-full rounded-xl border border-dashed border-white/10 px-4 py-9 text-center outline-none transition-colors duration-(--dur-fast) hover:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="block text-sm font-medium">Nothing written yet</span>
          <span className="mt-1 block text-xs text-muted-foreground">Edit to add notes, tags, a link or a project.</span>
        </button>
      ) : (
        <div className={cn((resource.url || hasChips) && "border-t border-white/[0.08] pt-5")}>
          <ResourceEditor bare editable={false} content={resource.content} onChange={() => {}} />
        </div>
      )}
    </div>
  );
}

interface PillOption {
  id: string;
  label: string;
  icon?: string;
  color?: string;
}

/** One property row (label cell + value cell) for the edit form's grid. */
function PillMultiSelect({
  label,
  options,
  selectedIds,
  onChange,
}: {
  label: string;
  options: PillOption[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const selected = options.filter((o) => selectedIds.includes(o.id));

  function toggle(id: string) {
    onChange(selectedIds.includes(id) ? selectedIds.filter((s) => s !== id) : [...selectedIds, id]);
  }

  return (
    <>
      <PropLabel>{label}</PropLabel>
      <div className="flex min-h-8 flex-wrap items-center gap-1.5">
        {selected.map((o) => (
          <span key={o.id} className={CHIP}>
            {o.icon && <EntityIcon icon={o.icon} color={o.color} size={12} />}
            <span className="truncate">{o.label}</span>
          </span>
        ))}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-white/20 text-muted-foreground transition-colors duration-(--dur-fast) hover:border-foreground/40 hover:text-foreground"
              aria-label={`Add ${label.toLowerCase()}`}
            >
              <Plus className="h-3 w-3" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-56 p-1">
            <div className="max-h-48 space-y-0.5 overflow-y-auto">
              {options.length ? (
                options.map((o) => (
                  <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded-sm px-1.5 py-1 text-sm hover:bg-accent">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(o.id)}
                      onChange={() => toggle(o.id)}
                      className="h-3.5 w-3.5 rounded border-input"
                    />
                    {o.icon && <EntityIcon icon={o.icon} color={o.color} size={14} />}
                    {o.label}
                  </label>
                ))
              ) : (
                <p className="px-1.5 py-1 text-sm text-muted-foreground">Nothing to link</p>
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </>
  );
}
