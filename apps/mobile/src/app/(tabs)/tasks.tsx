import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, SectionList, Text } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "../../lib/session";
import { useOutbox } from "../../lib/outboxContext";
import { withOfflineCache } from "../../lib/cache";
import type { Task } from "@mogoj/shared";
import { applyTaskEdits, pendingCreates, type TaskRow } from "../../lib/outbox";
import { colors, motion, space } from "../../lib/theme";
import { EmptyState, Screen, styles, useBottomInset } from "../../components/ui";
import { STATUSES, TaskSheet } from "../../components/TaskSheet";
import { TaskItem, type ListedTask } from "../../components/TaskItem";
import { OfflineMarker } from "../../components/TabBar";

export default function Tasks() {
  const { api, status } = useSession();
  const outbox = useOutbox();
  const bottom = useBottomInset();
  const [refreshing, setRefreshing] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [editing, setEditing] = useState<TaskRow | null>(null);

  // Full list on every load: simpler than updatedSince deltas and it also notices deleted tasks.
  const tasks = useQuery({
    queryKey: ["tasks"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.tasks", () => api.request<ListedTask[]>("GET", "/tasks")),
  });

  const rows = useMemo(() => {
    const serverIds = new Set((tasks.data ?? []).map((t) => (t as { clientId?: string | null }).clientId).filter((c): c is string => !!c));
    // Tasks made on the phone and not synced yet: shown first in To do until the server returns them.
    const created: TaskRow[] = pendingCreates(outbox.queue, "task", serverIds).map((c) => ({
      key: c.key,
      opId: c.opId,
      sync: c.sync,
      error: c.error,
      task: {
        id: c.key,
        title: c.title,
        status: "todo",
        priority: (c.input.priority as Task["priority"]) ?? "medium",
        dueDate: (c.input.dueDate as string | undefined) ?? null,
        tags: [],
        updatedAt: "",
      } as unknown as Task,
    }));
    return [...created, ...applyTaskEdits(tasks.data ?? [], outbox.queue)];
  }, [tasks.data, outbox.queue]);
  const sections = STATUSES.map((st) => {
    const data = rows.filter((r) => r.task.status === st.value);
    return { key: st.value, title: st.label, count: data.length, data: st.value === "done" && !showDone ? [] : data };
  }).filter((sec) => sec.count > 0);
  const serverTask = (id: string) => tasks.data?.find((t) => t.id === id);

  async function refresh() {
    setRefreshing(true);
    await outbox.flush();
    await tasks.refetch();
    setRefreshing(false);
  }

  function toggleDone(row: TaskRow) {
    const server = serverTask(row.task.id);
    if (server) outbox.editTask(server, { status: row.task.status === "done" ? "todo" : "done" });
  }

  function onRowPress(row: TaskRow) {
    // A new task still on its way to the server has nothing to edit yet.
    if (row.sync === "pending" && !serverTask(row.task.id)) return;
    if (row.sync !== "failed" || !row.opId) return setEditing(row);
    const opId = row.opId;
    if (row.status === 409) {
      Alert.alert("Changed on another device", "This task was edited elsewhere after your change. Which version should win?", [
        { text: "Use theirs", style: "destructive", onPress: () => outbox.discard(opId) },
        {
          text: "Keep mine",
          onPress: async () => {
            const fresh = (await tasks.refetch()).data?.find((t) => t.id === row.task.id);
            if (fresh) outbox.keepMine(opId, fresh.updatedAt);
          },
        },
      ]);
      return;
    }
    Alert.alert("Couldn't save this change", row.error ?? "The server rejected it.", [
      { text: "Discard", style: "destructive", onPress: () => outbox.discard(opId) },
      { text: "Try again", onPress: () => outbox.retry(opId) },
    ]);
  }

  return (
    <Screen title="Tasks" right={<OfflineMarker />}>
      <SectionList
        sections={sections}
        keyExtractor={(r) => r.key}
        stickySectionHeadersEnabled={false}
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingBottom: bottom, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor="#1a1d24" />}
        ListEmptyComponent={
          tasks.isPending ? (
            <ActivityIndicator color={colors.brand} style={{ marginTop: space.xl }} />
          ) : tasks.isError ? (
            <EmptyState title="Couldn't load your tasks" hint="Pull down to try again." />
          ) : (
            <EmptyState title="No tasks" hint="Process inbox items into tasks, or add them on the web." />
          )
        }
        renderSectionHeader={({ section }) => (
          <Pressable
            disabled={section.key !== "done"}
            onPress={() => setShowDone((v) => !v)}
            accessibilityRole={section.key === "done" ? "button" : "header"}
            style={{ flexDirection: "row", alignItems: "center", gap: space.xs, marginTop: space.md }}
          >
            <Text style={styles.section}>
              {section.title} · {section.count}
            </Text>
            {section.key === "done" ? (
              <Ionicons name={showDone ? "chevron-up" : "chevron-down"} size={14} color={colors.muted} />
            ) : null}
          </Pressable>
        )}
        renderItem={({ item: row, index }) => (
          <Animated.View
            entering={FadeInDown.duration(motion.slow).easing(motion.ease).delay(Math.min(index, 8) * 30)}
            exiting={FadeOut.duration(motion.fast)}
          >
            <TaskItem row={row} onPress={() => onRowPress(row)} onToggle={() => toggleDone(row)} />
          </Animated.View>
        )}
      />
      <TaskSheet row={editing} serverTask={editing ? serverTask(editing.task.id) : undefined} onClose={() => setEditing(null)} />
    </Screen>
  );
}
