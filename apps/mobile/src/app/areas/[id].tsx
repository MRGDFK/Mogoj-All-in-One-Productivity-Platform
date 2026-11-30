import { useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { Area } from "@mogoj/shared";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import { useSession } from "../../lib/session";
import { useOutbox } from "../../lib/outboxContext";
import { withOfflineCache } from "../../lib/cache";
import { applyTaskEdits, type TaskRow } from "../../lib/outbox";
import { areaContents } from "../../lib/para";
import type { ListedProject } from "../../lib/projects";
import { colors, space } from "../../lib/theme";
import { EmptyState, PressableCard, Progress, Screen, styles } from "../../components/ui";
import { EntityIcon } from "../../components/EntityIcon";
import { TaskItem, type ListedTask } from "../../components/TaskItem";
import { TaskSheet } from "../../components/TaskSheet";

/** One area: its projects with progress, and the tasks that sit directly in it. */
export default function AreaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, status } = useSession();
  const outbox = useOutbox();
  const router = useRouter();
  const [editing, setEditing] = useState<TaskRow | null>(null);
  const on = status === "signedIn";

  const areas = useQuery({ queryKey: ["areas", "active"], enabled: on, queryFn: () => withOfflineCache("mogoj.areas", () => api.request<Area[]>("GET", "/areas?status=active")) });
  const projects = useQuery({ queryKey: ["projects"], enabled: on, queryFn: () => withOfflineCache("mogoj.projects", () => api.request<ListedProject[]>("GET", "/projects")) });
  const tasks = useQuery({ queryKey: ["tasks"], enabled: on, queryFn: () => withOfflineCache("mogoj.tasks", () => api.request<ListedTask[]>("GET", "/tasks")) });

  const area = areas.data?.find((a) => a.id === id);
  const contents = useMemo(() => areaContents(id, projects.data ?? [], tasks.data ?? []), [id, projects.data, tasks.data]);
  const rows = useMemo(() => applyTaskEdits(contents.tasks, outbox.queue), [contents.tasks, outbox.queue]);
  const serverTask = (taskId: string) => tasks.data?.find((t) => t.id === taskId);
  const loading = areas.isPending || projects.isPending || tasks.isPending;

  return (
    <Screen title={area?.name ?? "Area"} subtitle={area?.description ?? undefined} onBack>
      <ScrollView style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl, gap: space.lg }}>
        {loading ? (
          <ActivityIndicator color={colors.brand} style={{ marginTop: space.xl }} />
        ) : !area ? (
          <EmptyState title="Area not found" hint="It may have been archived or deleted." />
        ) : (
          <>
            <View style={{ gap: space.sm }}>
              <Text style={styles.section} accessibilityRole="header">
                {contents.projects.length ? `Projects · ${contents.projects.length}` : "Projects"}
              </Text>
              {contents.projects.length === 0 ? (
                <Text style={styles.muted}>No projects in this area.</Text>
              ) : (
                contents.projects.map((p) => {
                  const total = p.totalTasks ?? 0;
                  const done = p.completedTasks ?? 0;
                  return (
                    <PressableCard key={p.id} accessibilityRole="button" onPress={() => router.navigate("/projects")} style={{ gap: space.sm }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                        <EntityIcon icon={p.icon} color={p.color} size={18} background fallback={FolderKanban} />
                        <Text style={[styles.text, { flex: 1, fontWeight: "600" }]} numberOfLines={1}>
                          {p.name}
                        </Text>
                        <Text style={[styles.muted, { fontVariant: ["tabular-nums"] }]}>{total ? `${done}/${total}` : "No tasks"}</Text>
                      </View>
                      <Progress value={total ? done / total : 0} />
                    </PressableCard>
                  );
                })
              )}
            </View>

            <View style={{ gap: space.sm }}>
              <Text style={styles.section} accessibilityRole="header">
                {rows.length ? `Tasks · ${rows.length}` : "Tasks"}
              </Text>
              {rows.length === 0 ? (
                <Text style={styles.muted}>No open tasks directly in this area.</Text>
              ) : (
                rows.map((row) => (
                  <TaskItem
                    key={row.key}
                    row={row}
                    hidePlace
                    onPress={() => setEditing(row)}
                    onToggle={() => {
                      const server = serverTask(row.task.id);
                      if (server) outbox.editTask(server, { status: row.task.status === "done" ? "todo" : "done" });
                    }}
                  />
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
      <TaskSheet row={editing} serverTask={editing ? serverTask(editing.task.id) : undefined} onClose={() => setEditing(null)} />
    </Screen>
  );
}
