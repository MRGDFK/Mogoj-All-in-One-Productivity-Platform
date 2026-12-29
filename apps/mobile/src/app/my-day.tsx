import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import type { JournalListItem } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { agenda, fullDay, shortDay } from "../lib/agenda";
import { localDayKey } from "../lib/deadline";
import { getJournalDay, greetingFor } from "../lib/myDay";
import { heatLevel, heatmapWeeks, journalStreak } from "../lib/journalHeatmap";
import { useTasks } from "../lib/useData";
import { useNow } from "../lib/useNow";
import { useWeather, type CurrentWeather } from "../lib/useWeather";
import { colors, radius, space, type } from "../lib/theme";
import { useActions } from "../components/Actions";
import { Icon, type IconName } from "../components/Icon";
import { Journal } from "../components/Journal";
import { placeOf, SectionHeader, SkeletonRows } from "../components/list";
import { TaskItem } from "../components/TaskItem";
import { Text } from "../components/Text";
import { Card, EmptyState, Screen, styles } from "../components/ui";
import { useRefresh } from "../components/useRefresh";
import { WeatherBackdrop } from "../components/WeatherBackdrop";

const TIME_FMT = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const WEATHER_ICON: Record<CurrentWeather["scene"], { day: IconName; night: IconName }> = {
  clear: { day: "sun", night: "moon" },
  partly: { day: "cloud-sun", night: "cloud-moon" },
  cloudy: { day: "cloud", night: "cloud" },
  fog: { day: "cloud-fog", night: "cloud-fog" },
  drizzle: { day: "cloud-rain", night: "cloud-rain" },
  rain: { day: "cloud-rain", night: "cloud-rain" },
  snow: { day: "cloud-snow", night: "cloud-snow" },
  storm: { day: "cloud-lightning", night: "cloud-lightning" },
};

/** Temperature and condition once known; until then the opt-in button (the system asks only on tap). */
function WeatherLine({ weather, status, locate }: ReturnType<typeof useWeather>) {
  if (weather) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: space.xs }}>
        <Icon name={WEATHER_ICON[weather.scene][weather.isDay ? "day" : "night"]} size={16} color={colors.muted} />
        <Text style={[styles.muted, { color: colors.foreground }]}>{weather.temp}</Text>
        <Text style={styles.muted}>· {weather.label}</Text>
      </View>
    );
  }
  if (status === "idle" || status === "locating") {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => void locate()}
        disabled={status === "locating"}
        hitSlop={8}
        style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: space.xs, minHeight: 32, opacity: status === "locating" ? 0.6 : 1 }}
      >
        <Icon name="map-pin" size={16} color={colors.muted} />
        <Text style={styles.muted}>{status === "locating" ? "Finding your location…" : "Show local weather"}</Text>
      </Pressable>
    );
  }
  return null;
}

/** My Day: the time and weather, what's left today, today's journal and the writing streak. */
export default function MyDay() {
  const { status, user } = useSession();
  const actions = useActions();
  const refreshControl = useRefresh();
  const now = useNow();
  const enabled = status === "signedIn";
  const { query, rows } = useTasks();
  const today = localDayKey(now);
  const plan = agenda(rows, today, today);
  const openToday = [...plan.overdue, ...plan.day.filter((r) => r.task.status !== "done")];
  const weather = useWeather();
  const day = getJournalDay(now);
  const firstName = user?.name.trim().split(/\s+/)[0];

  return (
    <Screen title="My Day" onBack>
      <ScrollView
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl }}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
      >
        <Card style={{ gap: 2, paddingRight: "42%" }}>
          <WeatherBackdrop hour={now.getHours()} weather={weather.weather} />
          <Text style={{ color: colors.foreground, fontSize: 40, lineHeight: 48, fontWeight: "200", fontVariant: ["tabular-nums"] }} numberOfLines={1} adjustsFontSizeToFit>
            {TIME_FMT.format(now)}
          </Text>
          <Text style={[type.heading, { color: colors.foreground }]}>
            {greetingFor(now.getHours())}
            {firstName ? `, ${firstName}` : ""}
          </Text>
          <Text style={styles.muted}>{shortDay(today)}</Text>
          <WeatherLine {...weather} />
        </Card>

        <SectionHeader title="Today" count={openToday.length} action="Add task" actionIcon="plus" onAction={() => actions.create("task", { dueKey: today })} />
        {query.isPending ? (
          <SkeletonRows count={3} />
        ) : !query.data ? (
          <EmptyState icon="cloud-off" title="Couldn't load today" hint="Check your connection, then pull down to try again." />
        ) : openToday.length ? (
          openToday.map((row, i) => <TaskItem key={row.key} row={row} place={placeOf(i, openToday.length)} />)
        ) : (
          <View style={s.clear}>
            <Text style={styles.muted}>Nothing left for today.</Text>
          </View>
        )}

        <SectionHeader title="Journal" />
        {/* Before 4 AM this is still last night's entry */}
        {day !== today ? <Text style={[type.meta, { color: colors.muted, marginBottom: space.sm }]}>{fullDay(day)}</Text> : null}
        {enabled ? <Journal key={day} day={day} /> : null}

        {enabled ? <Heatmap today={day} /> : null}
      </ScrollView>
    </Screen>
  );
}

const CELL = 14;
const GAP = 3;
const LABELS = 30;
const MIN_WEEKS = 4;
const MAX_WEEKS = 16;
const LEVEL_ALPHA = [0.05, 0.28, 0.48, 0.72, 1];

/** The last weeks of journal days (as many as fit the width), darker for more words, with the streak. */
function Heatmap({ today }: { today: string }) {
  const { api } = useSession();
  const list = useQuery({ queryKey: ["journal"], queryFn: () => api.request<JournalListItem[]>("GET", "/journal") });
  const [width, setWidth] = useState(0);
  const weekCount = width ? Math.max(MIN_WEEKS, Math.min(MAX_WEEKS, Math.floor((width - LABELS) / (CELL + GAP)))) : MAX_WEEKS;

  // A cleared entry keeps its row but isn't a logged day
  const logged = useMemo(() => (list.data ?? []).filter((e) => e.wordCount > 0 || e.highlight), [list.data]);
  const weeks = useMemo(() => heatmapWeeks(today, Object.fromEntries(logged.map((e) => [e.day, e.wordCount])), weekCount), [today, logged, weekCount]);
  const streak = useMemo(() => journalStreak(logged.map((e) => e.day), today), [logged, today]);

  if (!list.data) return null;
  if (!logged.length) {
    return <Text style={[styles.muted, { marginTop: space.lg }]}>Write a few words each day and your streak shows here.</Text>;
  }
  return (
    <Card style={{ gap: space.md, marginTop: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.sm }}>
        <Text style={[styles.text, { fontWeight: "600", flex: 1 }]}>Journal streak</Text>
        <Text style={styles.muted}>
          <Text style={[styles.text, { fontWeight: "600" }]}>{streak.current}</Text> {streak.current === 1 ? "day" : "days"} · longest{" "}
          <Text style={[styles.text, { fontWeight: "600" }]}>{streak.longest}</Text>
        </Text>
      </View>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: "row", gap: GAP }} accessibilityLabel={`${logged.length} days logged`}>
        <View style={{ width: LABELS - GAP, gap: GAP }}>
          {["Mon", "", "Wed", "", "Fri", "", ""].map((l, i) => (
            <Text key={i} style={{ height: CELL, lineHeight: CELL, fontSize: 10, color: colors.muted }}>
              {l}
            </Text>
          ))}
        </View>
        {weeks.map((w) => (
          <View key={w[0]!.day} style={{ gap: GAP }}>
            {w.map((c) => (
              <View
                key={c.day}
                style={{
                  width: CELL,
                  height: CELL,
                  borderRadius: 3,
                  backgroundColor: c.future ? "transparent" : c.words === undefined ? "rgba(255,255,255,0.05)" : brandAt(LEVEL_ALPHA[heatLevel(c.words)]!),
                  borderWidth: c.day === today ? 1 : 0,
                  borderColor: "rgba(255,255,255,0.4)",
                }}
              />
            ))}
          </View>
        ))}
      </View>
    </Card>
  );
}

function brandAt(alpha: number): string {
  const hex = colors.brand.replace("#", "");
  const n = parseInt(hex.length === 3 ? hex.replace(/./g, "$&$&") : hex, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

const s = StyleSheet.create({
  clear: { padding: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline },
});
