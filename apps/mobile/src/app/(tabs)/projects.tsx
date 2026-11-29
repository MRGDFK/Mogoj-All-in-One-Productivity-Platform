import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, RefreshControl, ScrollView, SectionList, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "../../lib/session";
import { useOutbox } from "../../lib/outboxContext";
import { withOfflineCache } from "../../lib/cache";
import { groupProjects, type ListedProject, type ProjectSection } from "../../lib/projects";
import { applyTaskEdits, pendingCreates, type TaskRow } from "../../lib/outbox";
import { colors, motion, radius, space } from "../../lib/theme";
import { EmptyState, PressableCard, Screen, styles, useBottomInset } from "../../components/ui";
import { Sheet } from "../../components/Sheet";
import { TaskItem, type ListedTask } from "../../components/TaskItem";
import { TaskSheet } from "../../components/TaskSheet";
import { OfflineMarker } from "../../components/TabBar";
import { EntityIcon } from "../../components/EntityIcon";
import { PriorityPill } from "../../components/Pills";
import { shouldBreathe } from "../../lib/pills";
import FolderKanban from "lucide-react-native/icons/folder-kanban";

const STATUS: Record<string, { label: string; color: string }> = {
  active: { label: "Active", color: colors.brand },
  on_hold: { label: "On hold", color: colors.prio.medium },
  completed: { label: "Completed", color: colors.prio.low },
};

function Progress({ value }: { value: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = withTiming(value, { duration: motion.slow * 2, easing: motion.ease });
  }, [value, w]);
  const fill = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View style={s.track}>
      <Animated.View style={[s.fill, fill]} />
    </View>
  );
}

type Project = ProjectSection["data"][number];

export default function Projects() {
  const { api, status } = useSession();
  const outbox = useOutbox();
  const bottom = useBottomInset();
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState<Project | null>(null);
  const [shown, setShown] = useState<Project | null>(null);
  const [editing, setEditing] = useState<TaskRow | null>(null);

  const projects = useQuery({
    queryKey: ["projects"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.projects", () => api.request<ListedProject[]>("GET", "/projects")),
  });
  const tasks = useQuery({
    queryKey: ["tasks"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.tasks", () => api.request<ListedTask[]>("GET", "/tasks")),
  });

  const sections = useMemo(() => groupProjects(projects.data ?? []), [projects.data]);
  const created = useMemo(() => {
    const serverIds = new Set((projects.data ?? []).map((p) => (p as { clientId?: string | null }).clientId).filter((c): c is string => !!c));
    return pendingCreates(outbox.queue, "project", serverIds);
  }, [projects.data, outbox.queue]);
  const projectTasks = useMemo(
    () => (shown ? applyTaskEdits((tasks.data ?? []).filter((t) => t.projectId === shown.id), outbox.queue) : []),
    [shown, tasks.data, outbox.queue],
  );
  const serverTask = (id: string) => tasks.data?.find((t) => t.id === id);

  async function refresh() {
    setRefreshing(true);
    await outbox.flush();
    await Promise.all([projects.refetch(), tasks.refetch()]);
    setRefreshing(false);
  }

  return (
    <Screen title="Projects" right={<OfflineMarker />}>
      <SectionList
        sections={sections}
        keyExtractor={(p) => p.id}
        stickySectionHeadersEnabled={false}
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingBottom: bottom, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor="#1a1d24" />}
        ListHeaderComponent={
          created.length ? (
            <View style={{ gap: space.sm }}>
              <Text style={[styles.section, { marginTop: space.md }]}>Waiting to sync · {created.length}</Text>
              {created.map((c) => (
                <PressableCard
                  key={c.key}
                  disabled={c.sync !== "failed"}
                  onPress={() =>
                    Alert.alert("Couldn't create this project", c.error ?? "The server rejected it.", [
                      { text: "Discard", style: "destructive", onPress: () => outbox.discard(c.opId) },
                      { text: "Try again", onPress: () => outbox.retry(c.opId) },
                    ])
                  }
                  style={{ flexDirection: "row", alignItems: "center", gap: space.md }}
                >
                  <EntityIcon size={18} background fallback={FolderKanban} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.text, { fontWeight: "600" }]} numberOfLines={2}>
                      {c.title}
                    </Text>
                    <Text style={c.sync === "failed" ? styles.error : styles.muted} numberOfLines={2}>
                      {c.sync === "failed" ? `${c.error ?? "Couldn't sync"}. Tap for options` : "Waiting to sync"}
                    </Text>
                  </View>
                </PressableCard>
              ))}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          projects.isPending ? (
            <ActivityIndicator color={colors.brand} style={{ marginTop: space.xl }} />
          ) : projects.isError ? (
            <EmptyState title="Couldn't load your projects" hint="Pull down to try again." />
          ) : (
            <EmptyState title="No projects yet" hint="Process an inbox item into a project, or create one on the web." />
          )
        }
        renderSectionHeader={({ section }) => {
          const area = section.data[0]?.area as { icon?: string; color?: string } | null | undefined;
          return (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: space.md }}>
              {area ? <EntityIcon icon={area.icon} color={area.color} size={14} /> : null}
              <Text style={styles.section} accessibilityRole="header">
                {section.title} · {section.data.length}
              </Text>
            </View>
          );
        }}
        renderItem={({ item: p, index }) => {
          const st = STATUS[p.status] ?? STATUS.active!;
          return (
            <Animated.View entering={FadeInDown.duration(motion.slow).easing(motion.ease).delay(Math.min(index, 8) * 30)}>
              <PressableCard
                onPress={() => {
                  setShown(p);
                  setOpen(p);
                }}
                style={{ gap: space.sm }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                  <EntityIcon icon={p.icon} color={p.color} size={18} background fallback={FolderKanban} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={[styles.text, { fontWeight: "600" }]} numberOfLines={2}>
                      {p.name}
                    </Text>
                    {shouldBreathe(p.priority, p.status) ? (
                      <View style={{ flexDirection: "row" }}>
                        <PriorityPill priority={p.priority} status={p.status} />
                      </View>
                    ) : null}
                  </View>
                  <View style={[s.pill, { borderColor: `${st.color}55`, backgroundColor: `${st.color}1f` }]}>
                    <Text style={[s.pillText, { color: st.color }]}>{st.label}</Text>
                  </View>
                </View>
                <Progress value={p.progress} />
                <Text style={styles.muted}>
                  {p.totalTasks ? `${p.completedTasks} of ${p.totalTasks} tasks done` : "No tasks yet"}
                </Text>
              </PressableCard>
            </Animated.View>
          );
        }}
      />

      <Sheet visible={!!open} onClose={() => setOpen(null)}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <EntityIcon icon={shown?.icon} color={shown?.color} size={20} background fallback={FolderKanban} />
          <Text style={[styles.title, { fontSize: 22, flex: 1 }]} numberOfLines={2}>
            {shown?.name}
          </Text>
        </View>
        <Text style={[styles.muted, { marginBottom: space.sm }]}>
          {shown?.area?.name ? `${shown.area.name} · ` : ""}
          {shown?.totalTasks ? `${shown.completedTasks} of ${shown.totalTasks} done` : "No tasks yet"}
        </Text>
        <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: space.sm, paddingBottom: space.sm }}>
          {projectTasks.length ? (
            projectTasks.map((row) => (
              <TaskItem
                key={row.key}
                row={row}
                hidePlace
                onPress={() => {
                  setOpen(null);
                  setEditing(row);
                }}
                onToggle={() => {
                  const server = serverTask(row.task.id);
                  if (server) outbox.editTask(server, { status: row.task.status === "done" ? "todo" : "done" });
                }}
              />
            ))
          ) : (
            <View style={{ alignItems: "center", paddingVertical: space.xl, gap: space.sm }}>
              <Ionicons name="checkbox-outline" size={28} color={colors.muted} />
              <Text style={styles.muted}>No tasks in this project yet</Text>
            </View>
          )}
        </ScrollView>
      </Sheet>

      <TaskSheet row={editing} serverTask={editing ? serverTask(editing.task.id) : undefined} onClose={() => setEditing(null)} />
    </Screen>
  );
}

const s = StyleSheet.create({
  pill: { paddingHorizontal: 10, height: 24, borderRadius: radius.pill, borderWidth: 1, justifyContent: "center" },
  pillText: { fontSize: 12, fontWeight: "600" },
  track: { height: 6, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.4)", overflow: "hidden" },
  fill: { height: "100%", borderRadius: 3, backgroundColor: colors.brand, boxShadow: "0 0 10px rgba(124,156,255,0.6)" },
});
