import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useQuery } from "@tanstack/react-query";
import type { HQDashboard } from "@mogoj/shared";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import { useSession } from "../../lib/session";
import { useOutbox } from "../../lib/outboxContext";
import { withOfflineCache } from "../../lib/cache";
import { applyTaskEdits, type TaskRow } from "../../lib/outbox";
import { homeStats } from "../../lib/home";
import { localDayKey } from "../../lib/deadline";
import { colors, motion, space } from "../../lib/theme";
import { EmptyState, PressableCard, Progress, Screen, styles, useBottomInset } from "../../components/ui";
import { TaskItem, type ListedTask } from "../../components/TaskItem";
import { TaskSheet } from "../../components/TaskSheet";
import { OfflineMarker } from "../../components/TabBar";
import { EntityIcon } from "../../components/EntityIcon";
import { refreshWidgets } from "../../widgets/refresh";

const DATE_FMT = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" });
const enter = (i: number) => FadeInDown.duration(motion.slow).easing(motion.ease).delay(Math.min(i, 8) * 30);

/** Home: the phone's HQ. Today at a glance, what's next, and how projects are moving. */
export default function Home() {
  const { api, status } = useSession();
  const outbox = useOutbox();
  const router = useRouter();
  const bottom = useBottomInset();
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<TaskRow | null>(null);

  const dashboard = useQuery({
    queryKey: ["dashboard"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.dashboard", () => api.request<HQDashboard>("GET", "/dashboard")),
  });
  const data = dashboard.data;
  // Keep the home-screen widgets in step with what Home shows
  useEffect(() => {
    if (data) refreshWidgets(data);
  }, [data]);

  // Pending ticks show straight away, before the outbox syncs them
  const today = useMemo(() => applyTaskEdits((data?.todayTasks ?? []) as ListedTask[], outbox.queue), [data, outbox.queue]);
  const upcoming = useMemo(() => applyTaskEdits((data?.upcomingTasks ?? []) as ListedTask[], outbox.queue).slice(0, 3), [data, outbox.queue]);
  const serverTask = (id: string) => data?.todayTasks.find((t) => t.id === id) ?? data?.upcomingTasks.find((t) => t.id === id);

  function toggleDone(row: TaskRow) {
    const server = serverTask(row.task.id);
    if (server) outbox.editTask(server, { status: row.task.status === "done" ? "todo" : "done" });
  }

  async function refresh() {
    setRefreshing(true);
    await outbox.flush();
    await dashboard.refetch();
    setRefreshing(false);
  }

  const stats = data ? homeStats(data, localDayKey()) : null;
  const tiles: { label: string; value: number; note?: string; href: Href; alert?: boolean }[] = stats
    ? [
        { label: "Due today", value: stats.dueToday, href: "/tasks" },
        { label: "Overdue", value: stats.overdue, href: "/tasks", alert: stats.overdue > 0 },
        { label: "In inbox", value: stats.inbox, href: "/inbox" },
        { label: "Done this week", value: stats.doneThisWeek, note: stats.weekNote, href: "/tasks" },
      ]
    : [];

  return (
    <Screen title={DATE_FMT.format(new Date())} right={<OfflineMarker />}>
      <ScrollView
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: bottom, gap: space.lg }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor="#1a1d24" />}
      >
        {!data ? (
          dashboard.isError ? (
            <EmptyState title="Couldn't load Home" hint="Pull down to try again." />
          ) : (
            <ActivityIndicator color={colors.brand} style={{ marginTop: space.xl }} />
          )
        ) : (
          <>
            <Text style={[styles.muted, { marginTop: -space.md }]}>{stats!.summary}</Text>

            <View style={s.grid}>
              {tiles.map((t, i) => (
                <Animated.View key={t.label} entering={enter(i)} style={s.tile}>
                  <PressableCard accessibilityRole="button" accessibilityLabel={`${t.label}: ${t.value}`} onPress={() => router.navigate(t.href)} style={{ gap: 2 }}>
                    <Text style={styles.muted}>{t.label}</Text>
                    <Text style={[s.number, t.alert && { color: colors.destructive }]}>{t.value}</Text>
                    {t.note ? <Text style={[styles.muted, { fontSize: 12 }]}>{t.note}</Text> : null}
                  </PressableCard>
                </Animated.View>
              ))}
            </View>

            <Section title="Today" count={today.filter((r) => r.task.status !== "done").length}>
              {today.length === 0 ? (
                <Text style={styles.muted}>Nothing due today. You&apos;re all caught up.</Text>
              ) : (
                today.map((row, i) => (
                  <Animated.View key={row.key} entering={enter(i + 4)}>
                    <TaskItem row={row} onPress={() => setEditing(row)} onToggle={() => toggleDone(row)} />
                  </Animated.View>
                ))
              )}
            </Section>

            {upcoming.length > 0 ? (
              <Section title="Up next">
                {upcoming.map((row) => (
                  <TaskItem key={row.key} row={row} onPress={() => setEditing(row)} onToggle={() => toggleDone(row)} />
                ))}
              </Section>
            ) : null}

            <Section title="Active projects" count={data.activeProjectCount}>
              {data.activeProjects.length === 0 ? (
                <Text style={styles.muted}>No active projects.</Text>
              ) : (
                data.activeProjects.slice(0, 5).map((p) => {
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
            </Section>
          </>
        )}
      </ScrollView>
      <TaskSheet row={editing} serverTask={editing ? serverTask(editing.task.id) : undefined} onClose={() => setEditing(null)} />
    </Screen>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text style={styles.section} accessibilityRole="header">
        {count !== undefined ? `${title} · ${count}` : title}
      </Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  tile: { width: "48.5%", flexGrow: 1 },
  number: { color: colors.foreground, fontSize: 30, fontWeight: "600", fontVariant: ["tabular-nums"] },
});
