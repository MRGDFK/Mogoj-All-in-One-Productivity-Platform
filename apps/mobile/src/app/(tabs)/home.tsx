import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import type { HQDashboard } from "@mogoj/shared";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import { useSession } from "../../lib/session";
import { useOutbox } from "../../lib/outboxContext";
import { withOfflineCache } from "../../lib/cache";
import { applyTaskEdits, type TaskRow } from "../../lib/outbox";
import { homeStats } from "../../lib/home";
import { localDayKey } from "../../lib/deadline";
import { colors, motion, radius, space } from "../../lib/theme";
import { Card, EmptyState, PressableCard, Progress, Screen, styles, useBottomInset } from "../../components/ui";
import { TaskItem, type ListedTask } from "../../components/TaskItem";
import { TaskSheet } from "../../components/TaskSheet";
import { RangReminders } from "../../components/RangReminders";
import { OfflineMarker } from "../../components/TabBar";
import { EntityIcon } from "../../components/EntityIcon";
import { refreshWidgets } from "../../widgets/refresh";

const DATE_FMT = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const enter = (i: number) => FadeInDown.duration(motion.slow).easing(motion.ease).delay(Math.min(i, 8) * 30);

/** HQ: the phone's dashboard. Today's numbers, what's waiting, what's due, how projects are moving. */
export default function Home() {
  const { api, status } = useSession();
  const outbox = useOutbox();
  const router = useRouter();
  const bottom = useBottomInset();
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<TaskRow | null>(null);
  // A task opened from Reminders may not be in today/upcoming, so remember its server copy.
  const [editingBase, setEditingBase] = useState<ListedTask | null>(null);

  const dashboard = useQuery({
    queryKey: ["dashboard"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.dashboard", () => api.request<HQDashboard>("GET", "/dashboard")),
  });
  const data = dashboard.data;
  // Keep the home-screen widgets in step with what HQ shows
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
  const openToday = today.filter((r) => r.task.status !== "done").length;
  const cells: { label: string; value: number; href: Href; alert?: boolean; hint?: string }[] = stats
    ? [
        { label: "Due today", value: stats.dueToday, href: "/tasks" },
        { label: "Overdue", value: stats.overdue, href: "/tasks", alert: stats.overdue > 0 },
        { label: "Inbox", value: stats.inbox, href: "/inbox" },
        { label: "Done (wk)", value: stats.doneThisWeek, href: "/tasks", hint: stats.weekNote },
      ]
    : [];

  return (
    <Screen
      title="HQ"
      subtitle={[DATE_FMT.format(new Date()), stats?.summary].filter(Boolean).join(" · ")}
      right={
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
          <OfflineMarker />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Search"
            onPress={() => router.push("/search")}
            hitSlop={8}
            style={({ pressed }) => [s.searchButton, pressed && { backgroundColor: colors.cardPressed }]}
          >
            <Ionicons name="search" size={20} color={colors.foreground} />
          </Pressable>
        </View>
      }
    >
      <ScrollView
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: bottom, gap: space.lg }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor="#1a1d24" />}
      >
        {!data ? (
          dashboard.isError ? (
            <EmptyState title="Couldn't load HQ" hint="Pull down to try again." />
          ) : (
            <ActivityIndicator color={colors.brand} style={{ marginTop: space.xl }} />
          )
        ) : (
          <>
            <RangReminders
              onOpen={(row, base) => {
                setEditingBase(base);
                setEditing(row);
              }}
            />

            {/* One strip, four equal cells: the numbers, not the chrome, take the space */}
            <Animated.View entering={enter(0)}>
              <Card style={s.strip}>
                {cells.map((c, i) => (
                  <Pressable
                    key={c.label}
                    accessibilityRole="button"
                    accessibilityLabel={`${c.label}: ${c.value}${c.hint ? `, ${c.hint}` : ""}`}
                    onPress={() => router.navigate(c.href)}
                    style={({ pressed }) => [s.cell, i > 0 && s.divider, pressed && { backgroundColor: colors.cardPressed }]}
                  >
                    <Text style={[s.number, c.alert && { color: colors.destructive }]}>{c.value}</Text>
                    <Text style={s.cellLabel} numberOfLines={1}>
                      {c.label}
                    </Text>
                  </Pressable>
                ))}
              </Card>
            </Animated.View>

            {stats!.inbox > 0 ? (
              <Animated.View entering={enter(1)}>
                <PressableCard
                  accessibilityRole="button"
                  accessibilityLabel={`${stats!.inbox} waiting in Inbox. Process`}
                  onPress={() => router.navigate("/inbox")}
                  style={s.row}
                >
                  <Ionicons name="file-tray-full-outline" size={20} color={colors.brand} />
                  <Text style={[styles.text, { flex: 1 }]}>
                    {stats!.inbox} {stats!.inbox === 1 ? "item" : "items"} waiting in Inbox
                  </Text>
                  <Text style={s.action}>Process</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.brand} />
                </PressableCard>
              </Animated.View>
            ) : null}

            <Section title="Today" count={openToday}>
              {today.length === 0 ? (
                <View style={s.well}>
                  <Text style={styles.text}>Nothing due today</Text>
                  <Text style={styles.muted}>You&apos;re all caught up. Got something on your mind?</Text>
                  <Pressable accessibilityRole="button" onPress={() => router.push("/capture")} style={({ pressed }) => [s.ghost, pressed && { backgroundColor: colors.cardPressed }]}>
                    <Ionicons name="add" size={18} color={colors.foreground} />
                    <Text style={[styles.text, { fontWeight: "600", fontSize: 15 }]}>Capture something</Text>
                  </Pressable>
                </View>
              ) : (
                today.map((row, i) => (
                  <Animated.View key={row.key} entering={enter(i + 2)}>
                    <TaskItem row={row} onPress={() => setEditing(row)} onToggle={() => toggleDone(row)} />
                  </Animated.View>
                ))
              )}
            </Section>

            {upcoming.length > 0 ? (
              <Section title="Up next" count={upcoming.length}>
                {upcoming.map((row) => (
                  <TaskItem key={row.key} row={row} onPress={() => setEditing(row)} onToggle={() => toggleDone(row)} />
                ))}
              </Section>
            ) : null}

            <Section title="Active projects" count={data.activeProjectCount}>
              {data.activeProjects.length === 0 ? (
                <View style={s.well}>
                  <Text style={styles.text}>No active projects</Text>
                  <Text style={styles.muted}>Projects you start show their progress here.</Text>
                </View>
              ) : (
                data.activeProjects.slice(0, 5).map((p) => {
                  const total = p.totalTasks ?? 0;
                  const done = p.completedTasks ?? 0;
                  return (
                    <PressableCard key={p.id} accessibilityRole="button" accessibilityLabel={`${p.name}, ${done} of ${total} tasks done`} onPress={() => router.navigate("/projects")} style={{ gap: space.sm }}>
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
      <TaskSheet
        row={editing}
        serverTask={editing ? (serverTask(editing.task.id) ?? (editingBase?.id === editing.task.id ? editingBase : undefined)) : undefined}
        onClose={() => {
          setEditing(null);
          setEditingBase(null);
        }}
      />
    </Screen>
  );
}

/** Section heading; a zero count is left off (the empty state already says it). */
function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text style={styles.section} accessibilityRole="header">
        {count ? `${title} · ${count}` : title}
      </Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  searchButton: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  strip: { flexDirection: "row", padding: 0 },
  cell: { flex: 1, minHeight: 72, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: space.xs },
  divider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.hairline },
  number: { color: colors.foreground, fontSize: 24, fontWeight: "600", fontVariant: ["tabular-nums"] },
  cellLabel: { color: colors.muted, fontSize: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md },
  action: { color: colors.brand, fontSize: 14, fontWeight: "600" },
  well: {
    gap: space.xs,
    padding: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.well,
    borderWidth: 1,
    borderColor: colors.hairline,
    boxShadow: "inset 0 1px 2px rgba(0,0,0,0.4)",
  },
  ghost: {
    marginTop: space.sm,
    alignSelf: "flex-start",
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(255,255,255,0.05)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
  },
});
