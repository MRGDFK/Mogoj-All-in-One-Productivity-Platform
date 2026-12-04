import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { recurrenceLabel, type Task } from "@mogoj/shared";
import type { TaskRow } from "../lib/outbox";
import { deadlineLabel, rangLabel, reminderLabel } from "../lib/deadline";
import { useNow } from "../lib/useNow";
import { RingingBell } from "./RingingBell";
import { colors, space } from "../lib/theme";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import { PressableCard, styles } from "./ui";
import { EntityIcon } from "./EntityIcon";
import { PriorityPill, TagChip } from "./Pills";

type Place = { name: string; icon?: string | null; color?: string | null };
/** GET /tasks embeds the project and area (name, icon, colour). */
export type ListedTask = Task & { project?: Place | null; area?: Place | null };

const chip = {
  flexDirection: "row",
  alignItems: "center",
  gap: 5,
  height: 22,
  paddingHorizontal: 7,
  borderRadius: 6,
  backgroundColor: "rgba(255,255,255,0.05)",
  maxWidth: 180,
} as const;

const rangChip = {
  flexDirection: "row",
  alignItems: "center",
  gap: 4,
  paddingHorizontal: 8,
  paddingVertical: 2,
  borderRadius: 999,
  borderWidth: 1,
  borderColor: "rgba(124,156,255,0.4)",
  backgroundColor: colors.brandSoft,
} as const;

/** A task as a glass card: done toggle, title, priority edge and dot, due label, place, sync state. */
export function TaskItem({ row, onPress, onToggle, hidePlace }: { row: TaskRow; onPress: () => void; onToggle: () => void; hidePlace?: boolean }) {
  const t = row.task as ListedTask;
  const done = t.status === "done";
  const due = deadlineLabel(t.dueDate);
  const place = hidePlace ? undefined : (t.project ?? t.area ?? undefined);
  const prio = colors.prio[t.priority];
  const now = useNow();
  const remind = done ? null : reminderLabel(t.remindAt, now);
  const rang = done ? null : rangLabel(t.remindAt, now);
  return (
    <PressableCard
      onPress={onPress}
      style={[
        { flexDirection: "row", alignItems: "flex-start", gap: space.md, paddingLeft: space.lg + 2 },
        rang ? { borderColor: "rgba(124,156,255,0.45)", backgroundColor: "rgba(124,156,255,0.06)" } : null,
      ]}
    >
      {/* Priority edge, like the web's list rows */}
      <View
        pointerEvents="none"
        style={{ position: "absolute", left: 0, top: "22%", bottom: "22%", width: 3, borderRadius: 2, backgroundColor: prio, boxShadow: `0 0 8px ${prio}` }}
      />
      <Pressable
        onPress={() => {
          void Haptics.impactAsync(done ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
          onToggle();
        }}
        hitSlop={12}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={done ? "Mark as not done" : "Mark as done"}
      >
        <Ionicons name={done ? "checkmark-circle" : "ellipse-outline"} size={24} color={done ? colors.prio.low : colors.muted} />
      </Pressable>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[styles.text, done && { color: colors.muted, textDecorationLine: "line-through" }]}>{t.title}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm, paddingTop: 2 }}>
          <PriorityPill priority={t.priority} status={t.status} />
          {place ? (
            <View style={chip}>
              <EntityIcon
                icon={place.icon}
                color={place.color}
                size={12}
                fallback={t.project ? FolderKanban : undefined}
              />
              <Text style={[styles.muted, { fontSize: 12 }]} numberOfLines={1}>
                {place.name}
              </Text>
            </View>
          ) : null}
          {due && !done ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Ionicons
                name="calendar-outline"
                size={13}
                color={due.tone === "overdue" ? colors.destructive : due.tone === "today" ? colors.prio.medium : colors.muted}
              />
              <Text
                style={[styles.muted, due.tone === "overdue" && { color: colors.destructive }, due.tone === "today" && { color: colors.prio.medium }]}
              >
                {due.label}
              </Text>
            </View>
          ) : null}
          {remind ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }} accessible accessibilityLabel={`Reminder ${remind}`}>
              <Ionicons name="notifications-outline" size={13} color={colors.brand} />
              <Text style={[styles.muted, { color: colors.brand, fontVariant: ["tabular-nums"] }]}>{remind}</Text>
            </View>
          ) : null}
          {rang ? (
            <View style={rangChip} accessible accessibilityLabel={`Reminder ${rang.toLowerCase()}`}>
              <RingingBell size={13} color={colors.brand} />
              <Text style={[styles.muted, { color: colors.brand, fontWeight: "600", fontSize: 12, fontVariant: ["tabular-nums"] }]}>{rang}</Text>
            </View>
          ) : null}
          {t.recurrence && !done ? (
            <Ionicons name="repeat" size={14} color={colors.muted} accessibilityLabel={`Repeats: ${recurrenceLabel(t.recurrence)}`} />
          ) : null}
          {row.sync === "pending" ? <Ionicons name="cloud-upload-outline" size={14} color={colors.muted} accessibilityLabel="Waiting to sync" /> : null}
        </View>
        {t.tags?.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {t.tags.map((tag) => (
              <TagChip key={tag.name} name={tag.name} color={tag.color} />
            ))}
          </View>
        ) : null}
        {row.sync === "failed" ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            <Ionicons name="alert-circle-outline" size={14} color={colors.destructive} />
            <Text style={[styles.error, { flex: 1 }]} numberOfLines={2}>
              {row.status === 409 ? "Changed on another device. Tap to choose" : `${row.error ?? "Couldn't save"}. Tap for options`}
            </Text>
          </View>
        ) : null}
      </View>
    </PressableCard>
  );
}
