import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { reminderState } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { useOutbox } from "../lib/outboxContext";
import { withOfflineCache } from "../lib/cache";
import { applyTaskEdits, type TaskPatch, type TaskRow } from "../lib/outbox";
import { rangLabel } from "../lib/deadline";
import { useNow } from "../lib/useNow";
import { colors, radius, space } from "../lib/theme";
import { styles } from "./ui";
import { RingingBell } from "./RingingBell";
import type { ListedTask } from "./TaskItem";

/**
 * Home's "Reminders": open tasks whose own reminder has rung, kept here until done, snoozed or dismissed.
 * Reads the same ["tasks"] query the reminder scheduler uses. Renders nothing when none have rung.
 */
export function RangReminders({ onOpen }: { onOpen: (row: TaskRow, server: ListedTask) => void }) {
  const { api, status } = useSession();
  const outbox = useOutbox();
  const now = useNow();
  const tasks = useQuery({
    queryKey: ["tasks"],
    enabled: status === "signedIn",
    queryFn: () =>
      withOfflineCache("mogoj.tasks", () => api.request<ListedTask[]>("GET", "/tasks")),
  });
  const rows = useMemo(
    () =>
      applyTaskEdits(tasks.data ?? [], outbox.queue)
        .filter((r) => reminderState(r.task, now) === "rang")
        .sort((a, b) => Date.parse(a.task.remindAt!) - Date.parse(b.task.remindAt!)),
    [tasks.data, outbox.queue, now],
  );
  if (!rows.length) return null;

  const server = (id: string) => tasks.data?.find((t) => t.id === id);
  const act = (row: TaskRow, patch: TaskPatch) => {
    const base = server(row.task.id);
    if (!base) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    outbox.editTask(base, patch);
  };

  return (
    <View style={s.card} accessibilityRole="summary">
      <View style={s.header}>
        <RingingBell size={16} color={colors.brand} />
        <Text
          style={[styles.section, { marginBottom: 0, color: colors.brand }]}
          accessibilityRole="header"
        >
          {`Reminders · ${rows.length}`}
        </Text>
      </View>
      {rows.map((row, i) => (
        <View key={row.key} style={[s.item, i > 0 && s.divider]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${row.task.title}, ${rangLabel(row.task.remindAt, now)?.toLowerCase()}. Open`}
            onPress={() => {
              const base = server(row.task.id);
              if (base) onOpen(row, base);
            }}
          >
            <Text style={[styles.text, { fontWeight: "600" }]} numberOfLines={2}>
              {row.task.title}
            </Text>
            <Text
              style={[
                styles.muted,
                { color: colors.brand, fontSize: 13, fontVariant: ["tabular-nums"] },
              ]}
            >
              {rangLabel(row.task.remindAt, now)}
            </Text>
          </Pressable>
          <View style={s.actions}>
            <Action
              icon="checkmark"
              label="Done"
              color={colors.prio.low}
              onPress={() => act(row, { status: "done" })}
            />
            <Action
              icon="time-outline"
              label="Snooze 1h"
              onPress={() => act(row, { remindAt: new Date(Date.now() + 3_600_000).toISOString() })}
            />
            <Action icon="close" label="Dismiss" onPress={() => act(row, { remindAt: null })} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Action({
  icon,
  label,
  onPress,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [s.action, pressed && { backgroundColor: colors.cardPressed }]}
    >
      <Ionicons name={icon} size={16} color={color ?? colors.muted} />
      <Text style={s.actionText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    padding: space.lg,
    gap: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(124,156,255,0.35)",
    backgroundColor: "rgba(124,156,255,0.06)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)",
  },
  header: { flexDirection: "row", alignItems: "center", gap: space.sm },
  item: { gap: space.sm, paddingTop: space.sm },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
    paddingTop: space.md,
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  action: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(255,255,255,0.04)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)",
  },
  actionText: { color: colors.foreground, fontSize: 14, fontWeight: "600" },
});
