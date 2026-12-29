"use client";

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type Ref, type SyntheticEvent } from "react";
import { Bell, Calendar, FolderKanban, X } from "lucide-react";
import type { CaptureToken, Priority } from "@mogoj/shared";
import { useAreas } from "@/hooks/useAreas";
import { useProjects } from "@/hooks/useProjects";
import {
  clearKinds,
  dismissToken,
  EMPTY_DRAFT,
  menuAt,
  pick,
  readDraft,
  setDate,
  typeText,
  type CaptureChoice,
  type CaptureDraft,
} from "@/lib/captureDraft";
import { cn, formatDate } from "@/lib/utils";
import { EntityIcon } from "@/components/shared/EntityIcon";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/shared/Popover";
import { PRIORITY_LABELS, PriorityIcon } from "@/components/shared/PriorityIcon";
import { DatePickerPopover, dateSummary } from "@/components/tasks/DatePickerPopover";

type Field = HTMLInputElement | HTMLTextAreaElement;

const PRIORITIES: Priority[] = ["critical", "high", "medium", "low"];
// Typing filters the list. Popovers inside a dialog can't be wheel-scrolled, so it never needs to scroll.
const MENU_MAX = 6;

/** Quick Capture's text and everything read from it; shared by the desktop dialog and the phone card. */
export function useCapture() {
  const [draft, setDraft] = useState<CaptureDraft>(EMPTY_DRAFT);
  const fieldRef = useRef<Field>(null);
  const { data: areas = [] } = useAreas({ status: "active" });
  const { data: activeProjects = [] } = useProjects({ status: "active" });
  const projects = activeProjects.filter((p) => areas.some((a) => a.id === p.areaId));
  return {
    draft,
    setDraft,
    fieldRef,
    areas,
    projects,
    read: readDraft(draft, new Date()),
    setText: (next: (text: string) => string) => setDraft((d) => typeText(d, next(d.text))),
    reset: () => setDraft(EMPTY_DRAFT),
  };
}
export type Capture = ReturnType<typeof useCapture>;

const TOKEN_TINT: Record<CaptureToken["kind"], string> = {
  date: "bg-brand/30",
  time: "bg-brand/30",
  priority: "bg-prio-high/30",
  project: "bg-white/20",
  area: "bg-white/20",
};
const PRIORITY_TINT: Record<Priority, string> = {
  low: "bg-prio-low/30",
  medium: "bg-prio-medium/30",
  high: "bg-prio-high/30",
  critical: "bg-prio-critical/35",
};

interface FieldProps {
  ref: Ref<never>;
  value: string;
  className: string;
  onChange: (e: SyntheticEvent<Field>) => void;
  onSelect: (e: SyntheticEvent<Field>) => void;
  onScroll: () => void;
  onClick: (e: React.MouseEvent<Field>) => void;
  onBlur: () => void;
  onKeyDown: (e: KeyboardEvent<Field>) => void;
  "aria-autocomplete": "list";
  "aria-controls"?: string;
  "aria-activedescendant"?: string;
}

/**
 * A plain input or textarea (`children` renders it with the given props) over a mirror of its text that paints
 * the recognised parts and anchors the !, @ and # menu. `textClassName` must hold everything that affects text
 * layout (font, padding, border width), so both layers wrap and line up the same.
 */
export function CaptureField({
  capture,
  multiline = false,
  className,
  textClassName,
  onKeyDown,
  children,
}: {
  capture: Capture;
  multiline?: boolean;
  className?: string;
  textClassName: string;
  onKeyDown?: (e: KeyboardEvent<Field>) => void;
  children: (props: FieldProps) => ReactNode;
}) {
  const { draft, setDraft, fieldRef, read, areas, projects } = capture;
  const mirrorRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [caret, setCaret] = useState<number | null>(null);
  const [closedAt, setClosedAt] = useState<number | null>(null);
  const [active, setActive] = useState({ query: "", index: 0 });
  const nextCaret = useRef<number | null>(null);

  const trigger = caret === null ? null : menuAt(draft, caret, new Date());
  const options = trigger ? menuOptions(trigger.char, trigger.query, projects, areas) : [];
  const open = trigger !== null && options.length > 0 && closedAt !== trigger.start;
  const index = trigger && active.query === trigger.query ? Math.min(active.index, options.length - 1) : 0;

  function syncScroll() {
    const field = fieldRef.current;
    if (!field || !mirrorRef.current) return;
    mirrorRef.current.scrollTop = field.scrollTop;
    mirrorRef.current.scrollLeft = field.scrollLeft;
  }

  useLayoutEffect(() => {
    if (nextCaret.current !== null) {
      fieldRef.current?.setSelectionRange(nextCaret.current, nextCaret.current);
      setCaret(nextCaret.current);
      nextCaret.current = null;
    }
    syncScroll();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- both layers only move when the text does
  }, [draft.text]);

  function readCaret(field: Field) {
    setCaret(field.selectionStart === field.selectionEnd ? field.selectionStart : null);
  }

  function choose(choice: CaptureChoice) {
    if (!trigger) return;
    const result = pick(draft, trigger, choice);
    nextCaret.current = result.caret;
    setDraft(result.draft);
  }

  function handleKeyDown(e: KeyboardEvent<Field>) {
    if (e.nativeEvent.isComposing) return;
    const plain = !e.metaKey && !e.ctrlKey && !e.altKey;
    if (open && plain) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : options.length - 1;
        setActive({ query: trigger.query, index: (index + step) % options.length });
        return;
      }
      if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey) {
        e.preventDefault();
        choose(options[index]!.choice);
        return;
      }
    }
    const { selectionStart, selectionEnd } = e.currentTarget;
    if (e.key === "Backspace" && plain && selectionStart === selectionEnd) {
      const token = read.tokens.find((t) => t.end === selectionStart);
      if (token) {
        e.preventDefault();
        setDraft(dismissToken(draft, token));
        return;
      }
    }
    onKeyDown?.(e);
  }

  /** The highlight sits behind the field, so find it by position. */
  function handleClick(e: React.MouseEvent<Field>) {
    if (e.currentTarget.selectionStart !== e.currentTarget.selectionEnd) return;
    const marks = [...(mirrorRef.current?.querySelectorAll("mark") ?? [])];
    const hit = marks.findIndex((el) =>
      [...el.getClientRects()].some((r) => e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom),
    );
    const token = read.tokens[hit];
    if (token) setDraft(dismissToken(draft, token));
  }

  return (
    <Popover open={open} onOpenChange={(next) => !next && trigger && setClosedAt(trigger.start)}>
      <div className={cn("relative", className)}>
        <div
          ref={mirrorRef}
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 select-none border-transparent text-transparent",
            multiline ? "overflow-y-auto whitespace-pre-wrap break-words" : "overflow-hidden whitespace-pre",
            textClassName,
          )}
        >
          <Mirror text={draft.text} tokens={read.tokens} anchorAt={open ? trigger.start : null} />
        </div>
        {children({
          ref: fieldRef as Ref<never>,
          value: draft.text,
          className: cn("relative block w-full bg-transparent text-foreground outline-none placeholder:text-muted-foreground", textClassName),
          onChange: (e) => {
            const { value, selectionStart } = e.currentTarget;
            const next = typeText(draft, value);
            setDraft(next);
            readCaret(e.currentTarget);
            // Closed with Esc: stays closed for this "@", not for the next one
            if (!menuAt(next, selectionStart ?? 0, new Date())) setClosedAt(null);
          },
          onSelect: (e) => readCaret(e.currentTarget),
          onScroll: syncScroll,
          onClick: handleClick,
          onBlur: () => setCaret(null),
          onKeyDown: handleKeyDown,
          "aria-autocomplete": "list",
          "aria-controls": open ? listId : undefined,
          "aria-activedescendant": open ? `${listId}-${index}` : undefined,
        })}
      </div>
      <PopoverContent
        role="presentation"
        side="bottom"
        sideOffset={6}
        collisionPadding={12}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        className="w-64 p-1"
      >
        <ul id={listId} role="listbox" aria-label={trigger ? MENU_LABELS[trigger.char] : undefined}>
          {options.map(({ choice, label, hint, icon }, i) => (
            <li
              key={choice.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === index}
              // Keep the focus (and the phone's keyboard) in the field
              onPointerDown={(e) => e.preventDefault()}
              onPointerMove={() => trigger && i !== index && setActive({ query: trigger.query, index: i })}
              onClick={() => choose(choice)}
              className={cn(
                "spotlight flex min-h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm pointer-coarse:min-h-11",
                i === index && "bg-white/[0.08]",
              )}
            >
              {icon}
              <span className="min-w-0 flex-1 truncate">{label}</span>
              {hint && <span className="max-w-24 truncate text-xs text-muted-foreground">{hint}</span>}
            </li>
          ))}
        </ul>
      </PopoverContent>
      <span role="status" className="sr-only">
        {open ? `${options.length} suggestions. ${options[index]?.label}` : ""}
      </span>
    </Popover>
  );
}

function Mirror({ text, tokens, anchorAt }: { text: string; tokens: CaptureToken[]; anchorAt: number | null }) {
  const out: ReactNode[] = [];
  let from = 0;
  // Plain text up to `to`, with the menu's anchor where the "@" is
  const plain = (to: number) => {
    if (anchorAt !== null && anchorAt >= from && anchorAt < to) {
      out.push(text.slice(from, anchorAt), <PopoverAnchor key="anchor" asChild><span /></PopoverAnchor>, text.slice(anchorAt, to));
    } else out.push(text.slice(from, to));
  };
  for (const t of tokens) {
    plain(t.start);
    out.push(
      <mark
        key={`${t.kind}-${t.start}`}
        className={cn(
          "rounded-[4px] box-decoration-clone text-transparent",
          t.kind === "priority" ? PRIORITY_TINT[t.value as Priority] : TOKEN_TINT[t.kind],
        )}
      >
        {text.slice(t.start, t.end)}
      </mark>,
    );
    from = t.end;
  }
  plain(text.length);
  // A trailing newline only takes up a line when something follows it
  return <>{out}{"\u200b"}</>;
}

const MENU_LABELS = { "!": "Priority", "@": "Projects", "#": "Areas" };

function menuOptions(char: "!" | "@" | "#", query: string, projects: Capture["projects"], areas: Capture["areas"]) {
  const all: { choice: CaptureChoice; label: string; hint?: string; icon: ReactNode }[] =
    char === "!"
      ? PRIORITIES.map((p) => ({ choice: { kind: "priority", id: p, name: p }, label: PRIORITY_LABELS[p], icon: <PriorityIcon priority={p} /> }))
      : char === "@"
        ? projects.map((p) => ({
            choice: { kind: "project", id: p.id, name: p.name, areaId: p.areaId },
            label: p.name,
            hint: areas.find((a) => a.id === p.areaId)?.name,
            icon: <EntityIcon icon={p.icon} color={p.color} fallback={FolderKanban} />,
          }))
        : areas.map((a) => ({
            choice: { kind: "area", id: a.id, name: a.name },
            label: a.name,
            icon: <EntityIcon icon={a.icon} color={a.color} />,
          }));
  const q = query.trimEnd().toLowerCase();
  const at = (label: string) => label.toLowerCase().indexOf(q);
  // Names that start with the query first
  return all
    .filter((o) => at(o.label) >= 0)
    .sort((a, b) => Number(at(a.label) > 0) - Number(at(b.label) > 0))
    .slice(0, MENU_MAX);
}

const PILL =
  "spotlight inline-flex h-8 max-w-full items-center rounded-full border border-white/10 bg-white/[0.04] text-xs font-medium shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] pointer-coarse:h-9";

/** What was understood, as removable pills; the date one opens the date picker. Before that, a hint on what can be typed. */
export function CapturePills({ capture, className }: { capture: Capture; className?: string }) {
  const { draft, setDraft, fieldRef, read, areas, projects } = capture;
  const { date, priority, areaId, timePast } = read;
  const project = projects.find((p) => p.id === read.project?.id);
  const area = areas.find((a) => a.id === areaId);
  const summary = date && dateSummary(date);

  function change(next: CaptureDraft) {
    setDraft(next);
    fieldRef.current?.focus();
  }
  const clear = (kind: CaptureToken["kind"]) => change(clearKinds(draft, [kind], new Date()));

  if (!summary && !priority && !area) {
    return (
      <p className={cn("flex min-h-8 items-center text-xs text-muted-foreground", className)}>
        Try “tomorrow 2pm”, !priority, @project or #area
      </p>
    );
  }
  return (
    <div className={cn("flex min-h-8 flex-wrap items-center gap-1.5", className)}>
      {date && summary && (
        <span className={PILL}>
          <DatePickerPopover value={date} onChange={(v) => setDraft(setDate(draft, v, new Date()))}>
            <button
              type="button"
              aria-label={`Date: ${summary}. Change`}
              className="flex h-full min-w-0 items-center gap-1.5 rounded-l-full pl-3 pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate">{summary}</span>
              {date.remindAt && <Bell className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden />}
            </button>
          </DatePickerPopover>
          <RemoveButton label="Remove date" onClick={() => change(setDate(draft, null, new Date()))} />
        </span>
      )}
      {priority && (
        <span className={cn(PILL, "gap-1.5 pl-3")}>
          <PriorityIcon priority={priority} size={14} />
          {PRIORITY_LABELS[priority]}
          <RemoveButton label="Remove priority" onClick={() => clear("priority")} />
        </span>
      )}
      {project && (
        <span className={cn(PILL, "gap-1.5 pl-3")}>
          <EntityIcon icon={project.icon} color={project.color} size={14} fallback={FolderKanban} />
          <span className="truncate">{project.name}</span>
          <RemoveButton label="Remove project" onClick={() => clear("project")} />
        </span>
      )}
      {area && (
        <span className={cn(PILL, "gap-1.5 pl-3", project && "pr-3")}>
          <EntityIcon icon={area.icon} color={area.color} size={14} />
          <span className="truncate">{area.name}</span>
          {/* With a project the area comes from it */}
          {!project && <RemoveButton label="Remove area" onClick={() => clear("area")} />}
        </span>
      )}
      {timePast && (
        <p role="status" className="w-full text-xs text-prio-medium">
          {formatPastTime(read.tokens)} has already passed today, so no reminder is set.
        </p>
      )}
    </div>
  );
}

function formatPastTime(tokens: CaptureToken[]) {
  const time = tokens.find((t) => t.kind === "time")?.value;
  return time ? formatDate(`2000-01-01T${time}`, "p") : "That time";
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="touch-hit relative flex h-full w-7 shrink-0 items-center justify-center rounded-r-full text-muted-foreground transition-colors duration-(--dur-fast) hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <X className="h-3.5 w-3.5" />
    </button>
  );
}
