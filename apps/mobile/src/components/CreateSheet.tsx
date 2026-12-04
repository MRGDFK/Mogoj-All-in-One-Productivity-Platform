import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useQuery } from "@tanstack/react-query";
import type { Area, Project, Task } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { useOutbox } from "../lib/outboxContext";
import { withOfflineCache } from "../lib/cache";
import { buildCreate, type Entity } from "../lib/outbox";
import { deadlineLabel, dueDateForDay } from "../lib/deadline";
import { colors, radius, space } from "../lib/theme";
import { Button, Chip, styles as ui } from "./ui";
import { Sheet } from "./Sheet";
import { DateSheet } from "./DateSheet";
import { PRIORITIES } from "./TaskSheet";

const TITLES: Record<Entity, { heading: string; placeholder: string; action: string }> = {
  task: { heading: "NEW TASK", placeholder: "What needs doing?", action: "Add task" },
  project: { heading: "NEW PROJECT", placeholder: "Project name", action: "Add project" },
  resource: { heading: "NEW RESOURCE", placeholder: "Title", action: "Add resource" },
};

const keyToLocalDate = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
};

/** The web's create dialogs, offline-first: saved to the outbox with a clientId and synced later. */
export function CreateSheet({ entity, onClose }: { entity: Entity | null; onClose: () => void }) {
  const { api } = useSession();
  const outbox = useOutbox();
  const [kind, setKind] = useState<Entity>("task"); // keeps the form while the sheet slides away
  const [title, setTitle] = useState("");
  const [areaId, setAreaId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [priority, setPriority] = useState<Task["priority"]>("medium");
  const [dueKey, setDueKey] = useState<string | null>(null);
  const [dateOpen, setDateOpen] = useState(false);
  const [type, setType] = useState<"note" | "link">("note");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  const areas = useQuery({
    queryKey: ["areas", "active"],
    enabled: !!entity,
    queryFn: () => withOfflineCache("mogoj.areas", () => api.request<Area[]>("GET", "/areas?status=active")),
  });
  const projects = useQuery({
    queryKey: ["projects"],
    enabled: !!entity,
    queryFn: () => withOfflineCache("mogoj.projects", () => api.request<Project[]>("GET", "/projects")),
  });

  useEffect(() => {
    if (!entity) return;
    setKind(entity);
    setTitle("");
    setAreaId("");
    setProjectId("");
    setPriority("medium");
    setDueKey(null);
    setType("note");
    setUrl("");
    setError(null);
  }, [entity]);

  const projectsInArea = useMemo(
    () => ((areaId ? projects.data?.filter((p) => p.areaId === areaId) : projects.data) ?? []).filter((p) => p.status !== "archived"),
    [projects.data, areaId],
  );

  function save() {
    const built = buildCreate(kind, {
      title,
      areaId: areaId || undefined,
      projectId: projectId || undefined,
      priority,
      dueDate: dueKey ? dueDateForDay(dueKey) : null,
      type,
      url,
    });
    if ("error" in built) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return setError(built.error);
    }
    outbox.create(kind, built.input);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  }

  const t = TITLES[kind];
  const due = dueKey ? deadlineLabel(dueDateForDay(dueKey)) : null;

  return (
    <Sheet visible={!!entity} onClose={onClose}>
      <Text style={ui.section}>{t.heading}</Text>
      <TextInput
        autoFocus
        style={[ui.input, s.title]}
        value={title}
        onChangeText={(v) => {
          setTitle(v);
          setError(null);
        }}
        placeholder={t.placeholder}
        placeholderTextColor={colors.muted}
        maxLength={kind === "project" ? 150 : 300}
        accessibilityLabel={t.placeholder}
      />

      <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: space.sm }} keyboardShouldPersistTaps="handled">
        {kind === "resource" ? (
          <>
            <View style={s.row}>
              <Chip label="Note" selected={type === "note"} onPress={() => setType("note")} />
              <Chip label="Link" selected={type === "link"} onPress={() => setType("link")} />
            </View>
            {type === "link" ? (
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
                keyboardType="url"
                accessibilityLabel="Link"
              />
            ) : null}
          </>
        ) : null}

        <Text style={ui.section}>{kind === "project" ? "AREA" : kind === "task" ? "AREA (OPTIONAL)" : "AREA (OR PICK A PROJECT BELOW)"}</Text>
        {areas.data?.length ? (
          <View style={s.row}>
            {areas.data.map((a) => (
              <Chip
                key={a.id}
                label={a.name}
                selected={areaId === a.id}
                onPress={() => {
                  setAreaId(areaId === a.id ? "" : a.id);
                  setProjectId("");
                  setError(null);
                }}
              />
            ))}
          </View>
        ) : (
          <Text style={ui.muted}>{areas.isPending ? "Loading areas…" : "No areas yet. Connect once to load them, or create one on the web."}</Text>
        )}

        {kind !== "project" && projectsInArea.length ? (
          <>
            <Text style={ui.section}>PROJECT (OPTIONAL)</Text>
            <View style={s.row}>
              {projectsInArea.map((p) => (
                <Chip
                  key={p.id}
                  label={p.name}
                  selected={projectId === p.id}
                  onPress={() => {
                    setProjectId(projectId === p.id ? "" : p.id);
                    setError(null);
                  }}
                />
              ))}
            </View>
          </>
        ) : null}

        {kind !== "resource" ? (
          <>
            <Text style={ui.section}>PRIORITY</Text>
            <View style={s.row}>
              {PRIORITIES.map((o) => (
                <Chip key={o.value} label={o.label} dot={colors.prio[o.value]} selected={priority === o.value} onPress={() => setPriority(o.value)} />
              ))}
            </View>
          </>
        ) : null}

        {kind === "task" ? (
          <>
            <Text style={ui.section}>DUE DATE</Text>
            <View style={[s.row, { alignItems: "center" }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Set due date"
                onPress={() => setDateOpen(true)}
                style={({ pressed }) => [s.date, pressed && { backgroundColor: colors.cardPressed }]}
              >
                <Ionicons name="calendar-outline" size={16} color={colors.foreground} />
                <Text style={s.dateText}>
                  {dueKey
                    ? `${keyToLocalDate(dueKey).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · ${due?.label}`
                    : "No due date"}
                </Text>
              </Pressable>
              {dueKey ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Clear due date" onPress={() => setDueKey(null)} style={s.clear}>
                  <Ionicons name="close" size={18} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
          </>
        ) : null}
      </ScrollView>

      <DateSheet
        visible={dateOpen}
        dateOnly
        value={{ dueKey, remindAt: null, repeat: null }}
        onClose={() => setDateOpen(false)}
        onDone={(v) => {
          setDueKey(v.dueKey);
          setDateOpen(false);
        }}
      />

      {error ? <Text style={ui.error}>{error}</Text> : null}
      <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button label="Cancel" tone="plain" onPress={onClose} />
        </View>
        <View style={{ flex: 2 }}>
          <Button label={t.action} onPress={save} />
        </View>
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 18, fontWeight: "600", marginBottom: space.xs },
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  date: {
    minHeight: 40,
    paddingHorizontal: space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.03)",
    borderColor: colors.border,
    borderWidth: 1,
  },
  dateText: { color: colors.foreground, fontSize: 15 },
  clear: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
});
