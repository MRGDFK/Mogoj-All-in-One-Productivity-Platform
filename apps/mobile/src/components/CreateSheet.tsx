import { useEffect, useState, type ReactNode } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { groupAreasBySection, normalizeSection, SECTION_MAX_LENGTH, type Area, type Priority } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { useOutbox } from "../lib/outboxContext";
import { useAreas, useProjects } from "../lib/useData";
import { ApiRequestError } from "../lib/apiClient";
import { ICON_COLORS } from "../lib/iconColors";
import { buildCreate, type Entity } from "../lib/outbox";
import { deadlineLabel, dueDateForDay } from "../lib/deadline";
import { colors, radius, space, type as scale } from "../lib/theme";
import { DateSheet } from "./DateSheet";
import { EntityIcon } from "./EntityIcon";
import { Icon, type IconName } from "./Icon";
import { IconSheet } from "./IconSheet";
import { PlaceSheet, placeName, type Place } from "./PlaceSheet";
import { PRIORITIES } from "./priorities";
import { PriorityIcon } from "./PriorityIcon";
import { Sheet } from "./Sheet";
import { Text, TextInput } from "./Text";
import { Button, Chip, styles as ui } from "./ui";

export type CreateKind = Entity | "area";
export interface CreatePreset {
  areaId?: string | null;
  projectId?: string | null;
  /** yyyy-MM-dd */
  dueKey?: string | null;
}

const TEXTS: Record<CreateKind, { heading: string; placeholder: string; action: string; saved: string; max: number }> = {
  task: { heading: "New task", placeholder: "What needs doing?", action: "Add task", saved: "Task added", max: 300 },
  project: { heading: "New project", placeholder: "Project name", action: "Add project", saved: "Project added", max: 150 },
  resource: { heading: "New resource", placeholder: "Title", action: "Add resource", saved: "Resource added", max: 300 },
  area: { heading: "New area", placeholder: "Work, Home, Health…", action: "Add area", saved: "Area added", max: 100 },
};
const NOWHERE: Place = { areaId: null, projectId: null };

/**
 * One sheet to add a task, project, resource or area. The first three save offline-first through the
 * outbox; an area needs a connection, because the API can't recognise a repeated try of one.
 */
export function CreateSheet({ kind: asked, preset, onClose, onSaved }: { kind: CreateKind | null; preset?: CreatePreset; onClose: () => void; onSaved?: (message: string) => void }) {
  const { api } = useSession();
  const outbox = useOutbox();
  const queryClient = useQueryClient();
  const { areas } = useAreas();
  const { projects } = useProjects();
  const [kind, setKind] = useState<CreateKind>("task"); // keeps the form while the sheet slides away
  /** The form to return to once the area it needed exists, with the name typed so far. */
  const [resume, setResume] = useState<{ kind: CreateKind; title: string } | null>(null);
  const [title, setTitle] = useState("");
  const [place, setPlace] = useState<Place>(NOWHERE);
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueKey, setDueKey] = useState<string | null>(null);
  const [type, setType] = useState<"note" | "link">("note");
  const [url, setUrl] = useState("");
  const [section, setSection] = useState("");
  const [look, setLook] = useState<{ icon: string; color: string }>({ icon: "Rocket", color: ICON_COLORS[0] });
  const [picking, setPicking] = useState<"date" | "place" | "priority" | "icon" | null>(null);
  const [error, setError] = useState<string | null>(null);

  function start(next: CreateKind, from?: CreatePreset, name = "") {
    setKind(next);
    setTitle(name);
    setPlace({ areaId: from?.areaId ?? null, projectId: from?.projectId ?? null });
    setPriority("medium");
    setDueKey(from?.dueKey ?? null);
    setType("note");
    setUrl("");
    setSection("");
    setLook({ icon: next === "area" ? "Folder" : "Rocket", color: ICON_COLORS[0] });
    setPicking(null);
    setError(null);
  }
  useEffect(() => {
    if (!asked) return;
    setResume(null);
    // With no area to put it in, a project starts by making one
    if (asked === "project" && !areas.length) {
      setResume({ kind: "project", title: "" });
      start("area");
    } else start(asked, preset);
    // Fresh form each time it opens; the lists may refetch while it is open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, preset]);

  const addArea = useMutation({
    mutationFn: () =>
      api.request<Area>("POST", "/areas", { name: title.trim(), icon: look.icon, color: look.color, ...(normalizeSection(section) && { section: normalizeSection(section) }) }),
    onSuccess: (area) => {
      queryClient.setQueryData<Area[]>(["areas", "active"], (list) => [...(list ?? []), area]);
      void queryClient.invalidateQueries({ queryKey: ["areas"] });
      onSaved?.(TEXTS.area.saved);
      if (resume) {
        start(resume.kind, { areaId: area.id }, resume.title);
        setResume(null);
      } else onClose();
    },
    onError: (err) => setError(err instanceof ApiRequestError && err.status > 0 ? err.message : "Adding an area needs a connection. Try again when you're online."),
  });

  function save() {
    if (kind === "area") {
      if (!title.trim()) return fail("Give it a name");
      return addArea.mutate();
    }
    const built = buildCreate(kind, {
      title,
      areaId: place.areaId ?? undefined,
      projectId: place.projectId ?? undefined,
      priority,
      dueDate: dueKey ? dueDateForDay(dueKey) : null,
      type,
      url,
      ...(kind === "project" && look),
    });
    if ("error" in built) return fail(built.error);
    outbox.create(kind, built.input);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onSaved?.(TEXTS[kind].saved);
    onClose();
  }
  function fail(message: string) {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setError(message);
  }
  function pickNext(what: typeof picking) {
    Keyboard.dismiss();
    setPicking(what);
  }

  const t = TEXTS[kind];
  const due = dueKey ? deadlineLabel(dueDateForDay(dueKey)) : null;
  const where = placeName(place, areas, projects);
  const hasLook = kind === "project" || kind === "area";
  const sections = groupAreasBySection(areas).flatMap((g) => (g.key && g.label ? [g.label] : []));

  return (
    <Sheet visible={!!asked} onClose={onClose} title={t.heading}>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: space.md }} keyboardShouldPersistTaps="handled">
        <View style={s.titleRow}>
          {hasLook ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Change icon and colour" onPress={() => pickNext("icon")} style={({ pressed }) => [s.look, pressed && { opacity: 0.7 }]}>
              <EntityIcon icon={look.icon} color={look.color} size={22} />
            </Pressable>
          ) : null}
          <TextInput
            autoFocus
            key={kind}
            style={[ui.input, s.title]}
            value={title}
            onChangeText={(v) => {
              setTitle(v);
              setError(null);
            }}
            placeholder={t.placeholder}
            placeholderTextColor={colors.muted}
            maxLength={t.max}
            returnKeyType="done"
            onSubmitEditing={save}
            accessibilityLabel={t.placeholder}
          />
        </View>

        {kind === "area" ? (
          <>
            {resume ? <Text style={ui.muted}>A project lives in an area: an ongoing part of your life, like Work, Home or Health. Add the first one here.</Text> : null}
            <TextInput
              style={ui.input}
              value={section}
              onChangeText={setSection}
              placeholder="Section (optional), like Work or Life"
              placeholderTextColor={colors.muted}
              maxLength={SECTION_MAX_LENGTH}
              accessibilityLabel="Section, optional"
            />
            {sections.length ? (
              <View style={s.row}>
                {sections.map((x) => (
                  <Chip key={x} label={x} selected={normalizeSection(section)?.toLowerCase() === x.toLowerCase()} onPress={() => setSection(x)} />
                ))}
              </View>
            ) : null}
          </>
        ) : (
          <>
            {kind === "resource" ? (
              <View style={s.row}>
                <Chip label="Note" selected={type === "note"} onPress={() => setType("note")} />
                <Chip label="Link" selected={type === "link"} onPress={() => setType("link")} />
              </View>
            ) : null}
            {kind === "resource" && type === "link" ? (
              <TextInput
                style={ui.input}
                value={url}
                onChangeText={(v) => {
                  setUrl(v);
                  setError(null);
                }}
                placeholder="https://…"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                accessibilityLabel="Link"
              />
            ) : null}
            <View style={s.row}>
              {kind !== "resource" ? (
                <Setting icon="calendar" label={due ? due.label : kind === "project" ? "End date" : "Date"} on={!!dueKey} say={due ? `Due ${due.label}` : "Set a date"} onPress={() => pickNext("date")} />
              ) : null}
              <Setting icon="folder-kanban" label={where ?? (kind === "project" ? "Choose an area" : "Project or area")} on={!!where} say={where ? `In ${where}` : "Choose where it goes"} onPress={() => pickNext("place")} />
              {kind !== "resource" ? (
                <Setting
                  icon={<PriorityIcon priority={priority} size={15} />}
                  label={PRIORITIES.find((p) => p.value === priority)!.label}
                  on={priority !== "medium"}
                  say={`Priority: ${priority}`}
                  onPress={() => setPicking(picking === "priority" ? null : "priority")}
                />
              ) : null}
            </View>
            {picking === "priority" ? (
              <View style={s.row}>
                {PRIORITIES.map((p) => (
                  <Chip
                    key={p.value}
                    label={p.label}
                    icon={<PriorityIcon priority={p.value} size={14} />}
                    selected={priority === p.value}
                    onPress={() => {
                      setPriority(p.value);
                      setPicking(null);
                    }}
                  />
                ))}
              </View>
            ) : null}
          </>
        )}
        {error ? (
          <Text style={ui.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button label={addArea.isPending ? "Adding…" : t.action} onPress={save} disabled={addArea.isPending || !title.trim()} />
      </ScrollView>

      <DateSheet
        visible={picking === "date"}
        dateOnly
        value={{ dueKey, remindAt: null, repeat: null }}
        onClose={() => setPicking(null)}
        onDone={(v) => {
          setDueKey(v.dueKey);
          setPicking(null);
        }}
      />
      <PlaceSheet
        visible={picking === "place"}
        value={place}
        areasOnly={kind === "project"}
        onPick={(p) => {
          setPlace(p);
          setError(null);
        }}
        onNewArea={() => {
          setResume({ kind, title });
          start("area");
        }}
        onClose={() => setPicking(null)}
      />
      <IconSheet visible={picking === "icon"} {...look} onChange={(next) => setLook((l) => ({ ...l, ...next }))} onClose={() => setPicking(null)} />
    </Sheet>
  );
}

/** A detail of the new thing: quiet until set. */
function Setting({ icon, label, on, say, onPress }: { icon: IconName | ReactNode; label: string; on: boolean; say: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={say}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [s.setting, on && s.settingOn, pressed && { backgroundColor: colors.cardPressed }]}
    >
      {typeof icon === "string" ? <Icon name={icon as IconName} size={16} color={on ? colors.brand : colors.muted} /> : icon}
      <Text style={[scale.label, { fontSize: 14, color: on ? colors.foreground : colors.muted, flexShrink: 1 }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  title: { flex: 1, fontSize: 17, fontWeight: "500" },
  look: { width: 50, height: 50, borderRadius: radius.sm, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  setting: {
    minHeight: 44,
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  settingOn: { backgroundColor: colors.brandSoft, borderColor: "rgba(124,156,255,0.45)" },
});
