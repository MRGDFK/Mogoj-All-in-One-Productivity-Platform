import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type TextInput, type TextInputSelectionChangeEvent } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useQuery } from "@tanstack/react-query";
import {
  captureInput,
  diffEdit,
  dismissToken,
  EMPTY_DRAFT,
  menuAt,
  pick,
  readDraft,
  setDate,
  typeText,
  type Area,
  type CaptureChoice,
  type CaptureDraft,
  type CaptureDateValue,
  type CaptureToken,
  type InboxType,
  type Priority,
  type Project,
} from "@mogoj/shared";
import { withOfflineCache } from "../lib/cache";
import { dateLabel, highlightParts, matchNames, type TextPart } from "../lib/capture";
import { dayKey } from "../lib/deadline";
import type { CapturedDetails } from "../lib/outbox";
import { useSession } from "../lib/session";
import { colors, radius, space } from "../lib/theme";
import { dateDraftSummary } from "./DateSheet";
import { EntityIcon } from "./EntityIcon";

const PRIORITIES: Priority[] = ["critical", "high", "medium", "low"];
export const priorityLabel = (p: Priority) => p[0]!.toUpperCase() + p.slice(1);
/** What fits above the keyboard; typing narrows it down. */
const MENU_MAX = 4;

/** Active areas and projects (same cached queries as the Process sheet). */
export function usePlaces() {
  const { api, status } = useSession();
  const enabled = status === "signedIn";
  const areas = useQuery({
    queryKey: ["areas", "active"],
    enabled,
    queryFn: () => withOfflineCache("mogoj.areas", () => api.request<Area[]>("GET", "/areas?status=active")),
  }).data ?? [];
  const projects = useQuery({
    queryKey: ["projects"],
    enabled,
    queryFn: () => withOfflineCache("mogoj.projects", () => api.request<Project[]>("GET", "/projects")),
  }).data ?? [];
  return { areas, projects };
}

const HIGHLIGHT = {
  date: { color: "#9db5ff", backgroundColor: "rgba(124,156,255,0.2)" },
  place: { color: colors.foreground, backgroundColor: "rgba(255,255,255,0.14)" },
};
const highlightStyle = ({ kind, value }: TextPart) =>
  kind === "priority"
    ? { color: colors.prio[value as Priority], backgroundColor: `${colors.prio[value as Priority]}2e` }
    : kind && HIGHLIGHT[kind];

/** A capture box's text and the details read from it; the web's rules, from @mogoj/shared. */
export function useCaptureText(initial: CaptureDraft = EMPTY_DRAFT) {
  const [draft, setDraft] = useState(initial);
  const [caret, setCaret] = useState(initial.text.length);
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  const nextCaret = useRef<number | null>(initial.text.length || null);
  const places = usePlaces();
  const now = new Date();
  const read = readDraft(draft, now);
  const trigger = menuAt(draft, caret, now);

  // Text changed from here, not the keyboard: put the caret where the change ended
  useEffect(() => {
    if (nextCaret.current === null) return;
    ref.current?.setSelection(nextCaret.current, nextCaret.current);
    nextCaret.current = null;
  }, [draft.text]);

  function setText(text: string) {
    const edit = diffEdit(draft.text, text);
    setCaret(edit.start + edit.inserted);
    setDraft(typeText(draft, text));
  }

  function edit(next: CaptureDraft, at: number) {
    setDraft(next);
    setCaret(at);
    nextCaret.current = at;
  }

  const plain = (d: CaptureDraft, kinds: CaptureToken["kind"][]) => read.tokens.filter((t) => kinds.includes(t.kind)).reduce(dismissToken, d);

  return {
    ...places,
    draft,
    text: draft.text,
    setText,
    read,
    trigger,
    dateLabel: dateLabel(read.date, now),
    /** For the TextInput holding the text. Highlights are styled children, which Android draws inside the field. */
    field: {
      ref,
      onChangeText: setText,
      onSelectionChange: (e: TextInputSelectionChangeEvent) => {
        const { start, end } = e.nativeEvent.selection;
        if (start === end) setCaret(start);
      },
      cursorColor: colors.brand,
      selectionHandleColor: colors.brand,
      selectionColor: "rgba(124,156,255,0.4)",
      children: draft.text
        ? highlightParts(draft.text, read.tokens).map((p, i) =>
            p.kind ? (
              <Text key={i} style={highlightStyle(p)}>
                {p.text}
              </Text>
            ) : (
              p.text
            ),
          )
        : null,
    },
    choose(choice: CaptureChoice) {
      if (!trigger) return;
      const next = pick(draft, trigger, choice);
      edit(next.draft, next.caret);
    },
    /** Types "!", "@" or "#" at the caret, which opens its menu; pressed again, takes it back. */
    toggleMenu(char: "!" | "@" | "#") {
      const from = trigger ? trigger.start : caret;
      const rest = draft.text.slice(trigger ? from + 1 + trigger.query.length : from);
      const before = draft.text.slice(0, from);
      const insert = trigger?.char === char ? "" : (/\S$/.test(before) ? " " : "") + char;
      edit(typeText(draft, before + insert + rest), from + insert.length);
      ref.current?.focus();
    },
    setDate: (value: CaptureDateValue) => setDraft(setDate(draft, value, new Date())),
    /** Drops the date; words it was read from stay as plain text. */
    removeDate: () => setDraft({ ...plain(draft, ["date", "time"]), date: null }),
    /** Turns what was understood back into plain text. */
    keepAsText: (kinds: CaptureToken["kind"][]) => setDraft(plain(draft, kinds)),
    /** `description`: a separate field for the body; lines pasted into the text itself stay part of it. */
    input: (type: InboxType, description = "") => captureInput(read, type, `${read.body}\n${description}`),
    reset() {
      setDraft(EMPTY_DRAFT);
      setCaret(0);
    },
  };
}
export type CaptureText = ReturnType<typeof useCaptureText>;

/** The !, @ or # menu while one is being typed. */
export function captureMenu({ trigger, areas, projects, choose }: CaptureText): ReactNode {
  if (!trigger) return null;
  const active = projects.filter((p) => p.status === "active" && areas.some((a) => a.id === p.areaId));
  const options: { name: string; choice: CaptureChoice; hint?: string; icon: ReactNode }[] =
    trigger.char === "!"
      ? PRIORITIES.map((p) => ({ name: priorityLabel(p), choice: { kind: "priority", id: p, name: p }, icon: <PriorityDot priority={p} /> }))
      : trigger.char === "@"
        ? active.map((p) => ({
            name: p.name,
            choice: { kind: "project", id: p.id, name: p.name, areaId: p.areaId },
            hint: areas.find((a) => a.id === p.areaId)?.name,
            icon: <EntityIcon icon={p.icon} color={p.color} />,
          }))
        : areas.map((a) => ({
            name: a.name,
            choice: { kind: "area", id: a.id, name: a.name },
            icon: <EntityIcon icon={a.icon} color={a.color} />,
          }));
  const matches = matchNames(options, trigger.query, MENU_MAX);
  if (!matches.length) return null;
  return (
    <View style={s.menu}>
      {matches.map((o) => (
        <Pressable
          key={o.choice.id}
          accessibilityRole="button"
          accessibilityLabel={o.hint ? `${o.name}, ${o.hint}` : o.name}
          onPress={() => {
            void Haptics.selectionAsync();
            choose(o.choice);
          }}
          style={({ pressed }) => [s.option, pressed && { backgroundColor: colors.cardPressed }]}
        >
          <View style={s.optionIcon}>{o.icon}</View>
          <Text style={s.optionText} numberOfLines={1}>
            {o.name}
          </Text>
          {o.hint ? (
            <Text style={s.hint} numberOfLines={1}>
              {o.hint}
            </Text>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

/** Under the Inbox's one-line box: the menu, otherwise what was understood. */
export function CaptureAssist({ capture }: { capture: CaptureText }) {
  const { read, areas, projects } = capture;
  const menu = captureMenu(capture);
  if (menu) return menu;

  const { date, priority } = read;
  const summary = capture.dateLabel;
  const project = projects.find((p) => p.id === read.project?.id);
  const area = areas.find((a) => a.id === read.areaId);
  if (!summary && !priority && !area) return null;
  return (
    <View style={s.pills}>
      {summary ? (
        <Pill
          icon={<Ionicons name={date?.remindAt ? "notifications-outline" : "calendar-outline"} size={14} color={date?.remindAt ? colors.brand : colors.muted} />}
          text={summary}
          onRemove={capture.removeDate}
        />
      ) : null}
      {priority ? (
        <Pill icon={<PriorityDot priority={priority} />} text={priorityLabel(priority)} onRemove={() => capture.keepAsText(["priority"])} />
      ) : null}
      {project ? (
        <Pill icon={<EntityIcon icon={project.icon} color={project.color} size={14} />} text={project.name} onRemove={() => capture.keepAsText(["project"])} />
      ) : null}
      {area ? (
        <Pill
          icon={<EntityIcon icon={area.icon} color={area.color} size={14} />}
          text={area.name}
          // With a project the area comes from it
          onRemove={project ? undefined : () => capture.keepAsText(["area"])}
        />
      ) : null}
      <PastTime capture={capture} />
    </View>
  );
}

/** "today at 2pm" typed at 3pm. */
export function PastTime({ capture }: { capture: CaptureText }) {
  return capture.read.timePast ? (
    <Text accessibilityLiveRegion="polite" style={s.past}>
      That time has passed today, so no reminder is set.
    </Text>
  ) : null;
}

const detailsSummary = (d: Pick<CapturedDetails, "dueDate" | "remindAt" | "recurrence">) =>
  dateDraftSummary({
    dueKey: d.dueDate ? dayKey(d.dueDate) : null,
    remindAt: d.remindAt ? new Date(d.remindAt) : null,
    repeat: d.recurrence ?? null,
  });

/** "Wed, 30 Dec · 2:00 PM   High   Northwind rebrand" for a captured item; nothing when it has no details. */
export function DetailsLine({ details, areas, projects }: { details: CapturedDetails; areas: Area[]; projects: Project[] }) {
  const date = detailsSummary(details);
  const place = projects.find((p) => p.id === details.projectId)?.name ?? areas.find((a) => a.id === details.areaId)?.name;
  if (!date && !details.priority && !place) return null;
  return (
    <View style={s.line}>
      {date ? (
        <View style={s.detail}>
          {details.remindAt ? <Ionicons name="notifications-outline" size={12} color={colors.brand} /> : null}
          <Text style={s.hint}>{date}</Text>
        </View>
      ) : null}
      {details.priority ? (
        <View style={s.detail}>
          <PriorityDot priority={details.priority} />
          <Text style={s.hint}>{priorityLabel(details.priority)}</Text>
        </View>
      ) : null}
      {place ? (
        <Text style={s.hint} numberOfLines={1}>
          {place}
        </Text>
      ) : null}
    </View>
  );
}

const PriorityDot = ({ priority }: { priority: Priority }) => <View style={[s.dot, { backgroundColor: colors.prio[priority] }]} />;

function Pill({ icon, text, onRemove }: { icon: ReactNode; text: string; onRemove?: () => void }) {
  return (
    <View style={[s.pill, !onRemove && { paddingRight: space.md }]}>
      {icon}
      <Text style={s.pillText} numberOfLines={1}>
        {text}
      </Text>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Keep ${text} as plain text`}
          hitSlop={{ top: 6, bottom: 6, right: 6 }}
          onPress={() => {
            void Haptics.selectionAsync();
            onRemove();
          }}
          style={({ pressed }) => [s.remove, pressed && { opacity: 0.6 }]}
        >
          <Ionicons name="close" size={15} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  menu: { borderRadius: radius.md, backgroundColor: "rgba(0,0,0,0.25)", borderWidth: 1, borderColor: colors.border, paddingVertical: 4 },
  option: { flexDirection: "row", alignItems: "center", gap: space.sm, height: 44, paddingHorizontal: space.md, borderRadius: radius.sm },
  optionIcon: { width: 20, alignItems: "center" },
  optionText: { flex: 1, color: colors.foreground, fontSize: 15, fontWeight: "500" },
  hint: { color: colors.muted, fontSize: 12.5, flexShrink: 1 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    maxWidth: "100%",
    paddingLeft: space.md,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
  },
  pillText: { color: colors.foreground, fontSize: 13, fontWeight: "500", flexShrink: 1 },
  remove: { width: 32, height: 34, alignItems: "center", justifyContent: "center" },
  past: { width: "100%", color: colors.prio.medium, fontSize: 12.5 },
  line: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.md, rowGap: 2 },
  detail: { flexDirection: "row", alignItems: "center", gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
