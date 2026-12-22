import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { HQDashboard, JournalEntry, JournalListItem } from "@mogoj/shared";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import { useSession } from "../lib/session";
import { withOfflineCache } from "../lib/cache";
import { docToText, getJournalDay, greetingFor, textToDoc } from "../lib/myDay";
import { heatLevel, heatmapWeeks, journalStreak } from "../lib/journalHeatmap";
import { useNow } from "../lib/useNow";
import { useWeather, type CurrentWeather } from "../lib/useWeather";
import { WeatherBackdrop } from "../components/WeatherBackdrop";
import { colors, motion, radius, space } from "../lib/theme";
import { Card, Chip, EmptyState, PressableCard, Progress, Screen, styles, useBottomInset } from "../components/ui";
import { EntityIcon } from "../components/EntityIcon";

const enter = (i: number) => FadeInDown.duration(motion.slow).easing(motion.ease).delay(Math.min(i, 8) * 30);
const DATE_FMT = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const TIME_FMT = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const WEATHER_ICON: Record<CurrentWeather["scene"], { day: keyof typeof Ionicons.glyphMap; night: keyof typeof Ionicons.glyphMap }> = {
  clear: { day: "sunny-outline", night: "moon-outline" },
  partly: { day: "partly-sunny-outline", night: "cloudy-night-outline" },
  cloudy: { day: "cloud-outline", night: "cloud-outline" },
  fog: { day: "reorder-two-outline", night: "reorder-two-outline" },
  drizzle: { day: "rainy-outline", night: "rainy-outline" },
  rain: { day: "rainy-outline", night: "rainy-outline" },
  snow: { day: "snow-outline", night: "snow-outline" },
  storm: { day: "thunderstorm-outline", night: "thunderstorm-outline" },
};

/** Temperature and condition once known; until then the opt-in button (the system asks only on tap). */
function WeatherLine({ weather, status, locate }: ReturnType<typeof useWeather>) {
  if (weather) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: space.xs }}>
        <Ionicons name={WEATHER_ICON[weather.scene][weather.isDay ? "day" : "night"]} size={16} color={colors.muted} />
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
        <Ionicons name="location-outline" size={16} color={colors.muted} />
        <Text style={styles.muted}>{status === "locating" ? "Finding your location…" : "Show local weather"}</Text>
      </Pressable>
    );
  }
  return null;
}

/** My Day: greeting, tasks / projects in one switcher, today's journal and the writing heatmap. */
export default function MyDay() {
  const { api, status, user } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const bottom = useBottomInset();
  const now = useNow();
  const enabled = status === "signedIn";
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<"tasks" | "projects">("tasks");

  const dashboard = useQuery({
    queryKey: ["dashboard"],
    enabled,
    queryFn: () => withOfflineCache("mogoj.dashboard", () => api.request<HQDashboard>("GET", "/dashboard")),
  });
  const openToday = (dashboard.data?.todayTasks ?? []).filter((t) => t.status !== "done");
  const weather = useWeather();
  const day = getJournalDay(now);
  const firstName = user?.name.trim().split(/\s+/)[0];

  async function refresh() {
    setRefreshing(true);
    await Promise.all([dashboard.refetch(), queryClient.invalidateQueries({ queryKey: ["journal"] })]);
    setRefreshing(false);
  }

  return (
    <Screen title="My Day" onBack>
      <ScrollView
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: bottom, gap: space.lg }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor="#1a1d24" />}
      >
        <Animated.View entering={enter(0)}>
          <Card style={{ gap: space.xs }}>
            <WeatherBackdrop hour={now.getHours()} weather={weather.weather} />
            <Text style={[styles.title, { fontSize: 26 }]}>
              {greetingFor(now.getHours())}
              {firstName ? `, ${firstName}` : ""}
            </Text>
            <Text style={{ color: colors.foreground, fontSize: 44, fontWeight: "200", fontVariant: ["tabular-nums"] }}>{TIME_FMT.format(now)}</Text>
            <Text style={styles.muted}>{DATE_FMT.format(now)}</Text>
            <WeatherLine {...weather} />
          </Card>
        </Animated.View>

        <Animated.View entering={enter(1)} style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Chip label={`Tasks${dashboard.data ? ` · ${openToday.length}` : ""}`} selected={tab === "tasks"} onPress={() => setTab("tasks")} />
            <Chip label={`Projects${dashboard.data ? ` · ${dashboard.data.activeProjectCount}` : ""}`} selected={tab === "projects"} onPress={() => setTab("projects")} />
          </View>
          {!dashboard.data ? (
            dashboard.isError ? <EmptyState title="Couldn't load today" hint="Pull down to try again." /> : <ActivityIndicator color={colors.brand} />
          ) : tab === "tasks" ? (
            openToday.length === 0 ? (
              <Card>
                <Text style={styles.muted}>Nothing left for today.</Text>
              </Card>
            ) : (
              openToday.map((t) => (
                <PressableCard key={t.id} accessibilityRole="button" onPress={() => router.push("/tasks")}>
                  <Text style={styles.text} numberOfLines={2}>
                    {t.title}
                  </Text>
                </PressableCard>
              ))
            )
          ) : dashboard.data.activeProjects.length === 0 ? (
            <Card>
              <Text style={styles.muted}>No active projects.</Text>
            </Card>
          ) : (
            dashboard.data.activeProjects.slice(0, 5).map((p) => {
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
        </Animated.View>

        <Animated.View entering={enter(2)}>{enabled ? <Journal key={day} day={day} /> : null}</Animated.View>

        <Animated.View entering={enter(3)}>{enabled ? <Heatmap today={day} /> : null}</Animated.View>
      </ScrollView>
    </Screen>
  );
}

const SAVE_DELAY_MS = 800;

/** Today's journal as a plain text box. Saves shortly after you stop typing and when you leave. */
function Journal({ day }: { day: string }) {
  const { api } = useSession();
  const queryClient = useQueryClient();
  const entry = useQuery({
    queryKey: ["journal", "day", day],
    queryFn: () => api.request<JournalEntry | null>("GET", `/journal/day/${day}`),
  });
  const save = useMutation({
    mutationFn: (text: string) => api.request<JournalEntry | null>("PUT", `/journal/day/${day}`, { content: textToDoc(text) }),
    onSuccess: (saved) => {
      queryClient.setQueryData(["journal", "day", day], saved);
      void queryClient.invalidateQueries({ queryKey: ["journal"], exact: true }); // the heatmap's list
    },
  });

  const initial = entry.data === undefined ? undefined : docToText(entry.data?.content ?? null);
  const [text, setText] = useState<string | null>(null);
  const dirty = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saveRef = useRef(save.mutate);
  saveRef.current = save.mutate;

  function flush() {
    clearTimeout(timer.current);
    if (dirty.current === null) return;
    const value = dirty.current;
    dirty.current = null;
    saveRef.current(value);
  }
  useEffect(() => flush, []);

  function onChange(value: string) {
    setText(value);
    dirty.current = value;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  }

  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.sm }}>
        <Text style={[styles.text, { fontWeight: "600" }]}>Journal</Text>
        <Text style={styles.muted}>{day}</Text>
        <Text style={[styles.muted, { marginLeft: "auto" }]}>{save.isPending ? "Saving…" : save.isError ? "Couldn't save" : save.isSuccess ? "Saved" : ""}</Text>
      </View>
      {entry.isPending ? (
        <ActivityIndicator color={colors.brand} />
      ) : entry.isError ? (
        // Never show an empty box when the load failed: typing would overwrite the entry
        <Card>
          <Text style={styles.muted}>Couldn&apos;t load today&apos;s journal. Pull down to try again.</Text>
        </Card>
      ) : initial === null ? (
        <Card>
          <Text style={styles.muted}>Today&apos;s entry has formatting (lists, bold…). Edit it on the web to keep it intact.</Text>
        </Card>
      ) : (
        <TextInput
          value={text ?? initial ?? ""}
          onChangeText={onChange}
          onBlur={flush}
          multiline
          placeholder="How was your day?"
          placeholderTextColor={colors.muted}
          textAlignVertical="top"
          style={{
            minHeight: 140,
            color: colors.foreground,
            fontSize: 15,
            lineHeight: 22,
            padding: space.md,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.1)",
            backgroundColor: "rgba(0,0,0,0.4)",
          }}
        />
      )}
    </View>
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

  return (
    <Card style={{ gap: space.md }} >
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
            <Text key={i} style={{ height: CELL, lineHeight: CELL, fontSize: 9, color: colors.muted }}>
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
