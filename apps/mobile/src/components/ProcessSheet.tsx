import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Text } from "./Text";
import { Icon, type IconName } from "./Icon";
import * as Haptics from "expo-haptics";
import { useQuery } from "@tanstack/react-query";
import type { Area, ProcessInboxItemInput, Project } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { useOutbox } from "../lib/outboxContext";
import { withOfflineCache } from "../lib/cache";
import { buildProcessInput, type InboxRow } from "../lib/outbox";
import { colors, space, type } from "../lib/theme";
import { useActions } from "./Actions";
import { TextButton } from "./list";
import { DetailsLine } from "./CaptureText";
import { Button, Chip, styles as ui } from "./ui";
import { Sheet } from "./Sheet";

type Target = ProcessInboxItemInput["target"];

const TARGETS: { value: Target; label: string; action: string; icon: IconName }[] = [
  { value: "task", label: "Task", action: "Create task", icon: "circle-check" },
  { value: "project", label: "Project", action: "Create project", icon: "folder-kanban" },
  { value: "resource", label: "Resource", action: "Save as resource", icon: "file-text" },
  { value: "discard", label: "Discard", action: "Discard", icon: "trash-2" },
];

export function ProcessSheet({ row, onClose }: { row: InboxRow | null; onClose: () => void }) {
  const { api } = useSession();
  const outbox = useOutbox();
  const actions = useActions();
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
    <Sheet visible={!!row} onClose={onClose} title={item?.title}>
      {item && target === "task" ? (
        <DetailsLine details={{ ...item.details, areaId: null, projectId: null }} areas={[]} projects={[]} />
      ) : null}

      <View style={s.row}>
        {TARGETS.map((t) => (
          <Chip
            key={t.value}
            label={t.label}
            selected={target === t.value}
            icon={<Icon name={t.icon} size={15} color={target === t.value ? colors.foreground : colors.muted} />}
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
            <Text style={s.label}>{target === "project" ? "Area" : "Area (optional)"}</Text>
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
              <Text style={ui.muted}>{areas.isPending ? "Loading areas…" : "No areas yet. An area is an ongoing part of your life, like Work, Home or Health."}</Text>
            )}
            {areas.isPending ? null : <TextButton start icon="plus" label="New area" onPress={() => actions.create("area")} />}
          </View>

          {target !== "project" && projectsInArea.length ? (
            <View style={{ gap: space.sm }}>
              <Text style={s.label}>Project (optional)</Text>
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
        <Text style={ui.muted}>It leaves your inbox and isn&apos;t kept.</Text>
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
  label: { ...type.meta, color: colors.muted },
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
});
