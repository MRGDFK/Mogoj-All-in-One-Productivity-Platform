import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useQuery } from "@tanstack/react-query";
import type { Area, ProcessInboxItemInput, Project } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { useOutbox } from "../lib/outboxContext";
import { withOfflineCache } from "../lib/cache";
import { buildProcessInput, type InboxRow } from "../lib/outbox";
import { colors, space } from "../lib/theme";
import { DetailsLine } from "./CaptureText";
import { Button, Chip, styles as ui } from "./ui";
import { Sheet } from "./Sheet";

type Target = ProcessInboxItemInput["target"];

const TARGETS: { value: Target; label: string; action: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: "task", label: "Task", action: "Create task", icon: "checkbox-outline" },
  { value: "project", label: "Project", action: "Create project", icon: "folder-outline" },
  { value: "resource", label: "Resource", action: "Save as resource", icon: "document-text-outline" },
  { value: "discard", label: "Discard", action: "Discard", icon: "trash-outline" },
];

export function ProcessSheet({ row, onClose }: { row: InboxRow | null; onClose: () => void }) {
  const { api } = useSession();
  const outbox = useOutbox();
  // Keep showing the item while the sheet slides away.
  const [item, setItem] = useState(row);
  const [target, setTarget] = useState<Target>("task");
  const [areaId, setAreaId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const areas = useQuery({
    queryKey: ["areas", "active"],
    enabled: !!row,
    queryFn: () => withOfflineCache("mogoj.areas", () => api.request<Area[]>("GET", "/areas?status=active")),
  });
  const projects = useQuery({
    queryKey: ["projects"],
    enabled: !!row,
    queryFn: () => withOfflineCache("mogoj.projects", () => api.request<Project[]>("GET", "/projects")),
  });

  // Fresh form for every item.
  useEffect(() => {
    if (!row) return;
    setItem(row);
    setTarget("task");
    setAreaId(row.details.areaId ?? "");
    setProjectId(row.details.projectId ?? "");
    setError(null);
  }, [row]);

  const projectsInArea = useMemo(
    () => ((areaId ? projects.data?.filter((p) => p.areaId === areaId) : projects.data) ?? []).filter((p) => p.status !== "archived"),
    [projects.data, areaId],
  );

  function submit() {
    if (!item) return;
    const built = buildProcessInput(target, areaId, projectId, item.details);
    if ("error" in built) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return setError(built.error);
    }
    outbox.process(item.ref, item.title, built.input);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  }

  const action = TARGETS.find((t) => t.value === target)!.action;
  const needsPlace = target !== "discard";

  return (
    <Sheet visible={!!row} onClose={onClose}>
      <Text style={ui.section}>PROCESS</Text>
      <Text style={s.title} numberOfLines={3}>
        {item?.title}
      </Text>
      {item && target === "task" ? (
        <DetailsLine details={{ ...item.details, areaId: null, projectId: null }} areas={[]} projects={[]} />
      ) : null}

      <View style={s.row}>
        {TARGETS.map((t) => (
          <Chip
            key={t.value}
            label={t.label}
            selected={target === t.value}
            icon={<Ionicons name={t.icon} size={15} color={target === t.value ? colors.foreground : colors.muted} />}
            onPress={() => {
              setTarget(t.value);
              setError(null);
            }}
          />
        ))}
      </View>

      {needsPlace ? (
        <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ gap: space.md }}>
          <View style={{ gap: space.sm }}>
            <Text style={ui.section}>{target === "project" ? "AREA" : "AREA (OPTIONAL)"}</Text>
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
              <Text style={ui.muted}>
                {areas.isPending ? "Loading areas…" : "No areas yet. Connect once to load them, or create one on the web."}
              </Text>
            )}
          </View>

          {target !== "project" && projectsInArea.length ? (
            <View style={{ gap: space.sm }}>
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
            </View>
          ) : null}
        </ScrollView>
      ) : (
        <Text style={ui.muted}>The item is marked processed and leaves your inbox.</Text>
      )}

      {error ? <Text style={ui.error}>{error}</Text> : null}
      <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button label="Cancel" tone="plain" onPress={onClose} />
        </View>
        <View style={{ flex: 2 }}>
          <Button label={action} tone={target === "discard" ? "danger" : "brand"} onPress={submit} />
        </View>
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  title: { color: colors.foreground, fontSize: 20, fontWeight: "600", lineHeight: 26, marginBottom: space.xs },
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
});
