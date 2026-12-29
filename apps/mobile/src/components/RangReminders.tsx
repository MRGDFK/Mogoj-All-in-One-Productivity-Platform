import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "./Text";
import { Icon, type IconName } from "./Icon";
import * as Haptics from "expo-haptics";
import { reminderState } from "@mogoj/shared";
import type { TaskRow } from "../lib/outbox";
import { useTasks } from "../lib/useData";
import { rangLabel } from "../lib/deadline";
import { useNow } from "../lib/useNow";
import { colors, radius, space } from "../lib/theme";
import { styles } from "./ui";
import { useActions } from "./Actions";
import { RingingBell } from "./RingingBell";

/**
 * HQ's "Reminders": open tasks whose own reminder has rung, kept here until done, snoozed or dismissed.
 * Renders nothing when none have rung.
 */
export function RangReminders() {
  const actions = useActions();
  const now = useNow();
  const { rows: all } = useTasks();
  const rows = useMemo(
    () => all.filter((r) => reminderState(r.task, now) === "rang").sort((a, b) => Date.parse(a.task.remindAt!) - Date.parse(b.task.remindAt!)),
    [all, now],
  );
  if (!rows.length) return null;

  const remind = (row: TaskRow, remindAt: string | null, message: string) => {
    const was = row.task.remindAt;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    actions.edit(row, { remindAt });
    actions.say(message, () => actions.edit(row, { remindAt: was }));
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
            onPress={() => actions.open(row)}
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
              icon="check"
              label="Done"
              color={colors.prio.low}
              onPress={() => actions.toggle(row)}
            />
            <Action
              icon="clock"
              label="Snooze 1h"
              onPress={() => remind(row, new Date(Date.now() + 3_600_000).toISOString(), "Snoozed for an hour")}
            />
            <Action icon="x" label="Dismiss" onPress={() => remind(row, null, "Reminder dismissed")} />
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
  icon: IconName;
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
      <Icon name={icon} size={16} color={color ?? colors.muted} />
      <Text style={s.actionText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    padding: space.lg,
    gap: space.sm,
    marginTop: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(124,156,255,0.35)",
    backgroundColor: "rgba(124,156,255,0.06)",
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
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  actionText: { color: colors.foreground, fontSize: 14, fontWeight: "600" },
});
