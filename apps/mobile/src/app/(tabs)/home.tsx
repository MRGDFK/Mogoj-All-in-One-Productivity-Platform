import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { useQuery } from "@tanstack/react-query";
import type { HQDashboard } from "@mogoj/shared";
import { useSession } from "../../lib/session";
import { useInboxRows, useOutbox } from "../../lib/outboxContext";
import { withOfflineCache } from "../../lib/cache";
import { agenda, dayTitle, shortDay, summaryLine, weekDays } from "../../lib/agenda";
import { localDayKey } from "../../lib/deadline";
import { useProjects, useTasks } from "../../lib/useData";
import { useNow } from "../../lib/useNow";
import { colors, radius, space, type } from "../../lib/theme";
import { useActions } from "../../components/Actions";
import { OptionRow, placeOf, SectionHeader, SkeletonRows, TextButton } from "../../components/list";
import { ProjectRow } from "../../components/ProjectRow";
import { RangReminders } from "../../components/RangReminders";
import { TaskItem } from "../../components/TaskItem";
import { Text } from "../../components/Text";
import { EmptyState, IconButton, Screen, styles, useBottomInset } from "../../components/ui";
import { useRefresh } from "../../components/useRefresh";
import { refreshWidgets } from "../../widgets/refresh";

const PROJECTS_SHOWN = 5;
const UPCOMING_SHOWN = 5;

/** HQ: run the day. What's late, what's due, what's next, and where projects stand. */
export default function Home() {
  const { api, status } = useSession();
  const { online } = useOutbox();
  const router = useRouter();
  const actions = useActions();
  const bottom = useBottomInset();
  const refreshControl = useRefresh();
  const today = localDayKey(useNow());
  const { query, rows, counts } = useTasks();
  const { projects } = useProjects();
  const inbox = useInboxRows().rows.length;
  const [picked, setPicked] = useState<string | null>(null);
  // A day picked yesterday is gone after midnight
  const day = picked && picked > today ? picked : today;
  const isToday = day === today;

  // Keep the home-screen widgets in step with what HQ shows
  const dashboard = useQuery({
    queryKey: ["dashboard"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.dashboard", () => api.request<HQDashboard>("GET", "/dashboard")),
  });
  useEffect(() => {
    if (dashboard.data) refreshWidgets(dashboard.data);
  }, [dashboard.data]);

  const plan = useMemo(() => agenda(rows, day, today), [rows, day, today]);
  const week = useMemo(() => weekDays(rows, today), [rows, today]);
  const active = projects.filter((p) => p.status === "active");
  const undated = rows.filter((r) => r.task.status !== "done" && !r.task.dueDate).length;
  const openCount = plan.day.filter((r) => r.task.status !== "done").length;
  const summary = summaryLine({ overdue: plan.overdue.length, today: week[0]!.open, inbox });

  return (
    <Screen
      title={shortDay(today)}
      subtitle={!online ? "Offline. Changes will sync later" : query.data ? summary : undefined}
      menu
      right={<IconButton icon="search" label="Search" onPress={() => router.push("/search")} />}
    >
      <ScrollView style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: bottom }} refreshControl={refreshControl}>
        <View style={s.week} accessibilityRole="tablist">
          {week.map((d) => (
            <Pressable
              key={d.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: d.key === day }}
              accessibilityLabel={`${dayTitle(d.key, today)}, ${d.open ? `${d.open} open` : "nothing due"}`}
              onPress={() => {
                void Haptics.selectionAsync();
                setPicked(d.key);
              }}
              style={({ pressed }) => [s.day, d.key === day && s.dayOn, pressed && { backgroundColor: colors.cardPressed }]}
            >
              <Text style={[type.micro, { color: d.key === day ? colors.foreground : colors.muted }]}>{d.weekday}</Text>
              <Text style={[type.heading, s.number, d.key === today && { color: colors.brand }]}>{d.day}</Text>
              <View style={[s.dot, d.open > 0 && { backgroundColor: d.key === today ? colors.brand : colors.muted }]} />
            </Pressable>
          ))}
        </View>

        {query.isPending ? (
          <View style={{ marginTop: space.lg }}>
            <SkeletonRows count={5} />
          </View>
        ) : !query.data ? (
          <EmptyState icon="cloud-off" title="Couldn't load your day" hint="Check your connection, then pull down to try again." />
        ) : (
          <>
            {isToday ? <RangReminders /> : null}

            {isToday && plan.overdue.length ? (
              <>
                <SectionHeader
                  title="Overdue"
                  count={plan.overdue.length}
                  tone="overdue"
                  action={plan.overdue.length > 1 ? "Move all to today" : "Move to today"}
                  onAction={() => actions.moveTo(plan.overdue, today)}
                />
                {plan.overdue.map((row, i) => (
                  <TaskItem key={row.key} row={row} place={placeOf(i, plan.overdue.length)} />
                ))}
              </>
            ) : null}

            <SectionHeader title={dayTitle(day, today)} count={openCount} action="Add task" actionIcon="plus" onAction={() => actions.create("task", { dueKey: day })} />
            {plan.day.length ? (
              plan.day.map((row, i) => <TaskItem key={row.key} row={row} hideDue place={placeOf(i, plan.day.length)} />)
            ) : (
              <View style={s.clear}>
                <Text style={[type.label, { color: colors.foreground }]}>{isToday && !plan.overdue.length ? "Your day is clear" : "Nothing due"}</Text>
                <Text style={styles.muted}>
                  {undated ? `${undated} ${undated === 1 ? "task has" : "tasks have"} no date yet. Hold one in Tasks to plan it.` : "Add a task here, or capture a thought with the + below."}
                </Text>
                {undated ? <TextButton start label="Go to Tasks" onPress={() => router.navigate("/tasks")} /> : null}
              </View>
            )}

            {isToday && plan.upcoming.length ? (
              <>
                <SectionHeader title="Next 7 days" count={plan.upcoming.length} />
                {plan.upcoming.slice(0, UPCOMING_SHOWN).map((row, i, list) => (
                  <TaskItem key={row.key} row={row} place={placeOf(i, list.length)} />
                ))}
              </>
            ) : null}

            {isToday && inbox ? (
              <View style={{ marginTop: space.lg }}>
                <OptionRow icon="inbox" label="Inbox" value={`${inbox} to sort`} place={placeOf(0, 1)} onPress={() => router.navigate("/inbox")} />
              </View>
            ) : null}

            {isToday ? (
              <>
                <SectionHeader
                  title="Projects"
                  count={active.length}
                  action={active.length ? "See all" : "New project"}
                  onAction={() => (active.length ? router.navigate("/projects") : actions.create("project"))}
                />
                {active.length ? (
                  active.slice(0, PROJECTS_SHOWN).map((p, i, list) => <ProjectRow key={p.id} project={p} counts={counts.get(p.id)} place={placeOf(i, list.length)} />)
                ) : (
                  <View style={s.clear}>
                    <Text style={styles.muted}>A project is anything that takes more than one task and has an end, like “Move house”.</Text>
                  </View>
                )}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  week: { flexDirection: "row", gap: 2, marginBottom: space.xs },
  day: { flex: 1, minHeight: 64, alignItems: "center", justifyContent: "center", gap: 2, borderRadius: radius.sm },
  dayOn: { backgroundColor: "rgba(255,255,255,0.08)" },
  number: { color: colors.foreground, fontVariant: ["tabular-nums"] },
  dot: { width: 4, height: 4, borderRadius: 2 },
  clear: { gap: space.xs, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, alignItems: "flex-start" },
});
