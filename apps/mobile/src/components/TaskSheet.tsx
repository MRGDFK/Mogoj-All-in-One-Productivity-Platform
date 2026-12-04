import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import type { Recurrence, Task } from "@mogoj/shared";
import { useOutbox } from "../lib/outboxContext";
import { dayKey, deadlineLabel, dueDateForDay } from "../lib/deadline";
import type { TaskPatch, TaskRow } from "../lib/outbox";
import { requestNotificationPermission } from "../lib/notifications";
import { colors, radius, space } from "../lib/theme";
import { Button, Chip, styles as ui } from "./ui";
import { Sheet } from "./Sheet";
import { DateSheet, dateDraftSummary } from "./DateSheet";

export const STATUSES: { value: Task["status"]; label: string }[] = [
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "in_review", label: "In review" },
  { value: "done", label: "Done" },
];

export const PRIORITIES: { value: Task["priority"]; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

/** Edits a task. `row.task` is what the phone shows (pending edits applied); `serverTask` is the version edits are based on. */
export function TaskSheet({ row, serverTask, onClose }: { row: TaskRow | null; serverTask?: Task; onClose: () => void }) {
  const outbox = useOutbox();
  // Keep the last task while the sheet slides away.
  const [shown, setShown] = useState<Task | undefined>(row?.task);
  const [base, setBase] = useState<Task | undefined>(serverTask);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<Task["status"]>("todo");
  const [priority, setPriority] = useState<Task["priority"]>("medium");
  const [dueKey, setDueKey] = useState<string | null>(null);
  const [repeat, setRepeat] = useState<Recurrence | null>(null);
  const [remindAt, setRemindAt] = useState<Date | null>(null);
  const [dateOpen, setDateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = row?.task;
    if (!t) return;
    setShown(t);
    setBase(serverTask);
    setTitle(t.title);
    setStatus(t.status);
    setPriority(t.priority);
    setDueKey(t.dueDate ? dayKey(t.dueDate) : null);
    setRepeat(t.recurrence ?? null);
    setRemindAt(t.remindAt ? new Date(t.remindAt) : null);
    setDateOpen(false);
    setError(null);
  }, [row, serverTask]);

  async function askPermission() {
    if (await requestNotificationPermission()) return;
    Alert.alert("Notifications are blocked", "Allow notifications for Mogoj in your phone's settings so this reminder can show.", [
      { text: "Not now", style: "cancel" },
      { text: "Open settings", onPress: () => void Linking.openSettings() },
    ]);
  }

  function save() {
    if (!shown || !base) return onClose();
    const trimmed = title.trim();
    if (!trimmed) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return setError("A task needs a title");
    }
    const patch: TaskPatch = {};
    if (trimmed !== shown.title) patch.title = trimmed;
    if (status !== shown.status) patch.status = status;
    if (priority !== shown.priority) patch.priority = priority;
    const shownKey = shown.dueDate ? dayKey(shown.dueDate) : null;
    if (dueKey !== shownKey) patch.dueDate = dueKey ? dueDateForDay(dueKey) : null;
    if (JSON.stringify(repeat) !== JSON.stringify(shown.recurrence ?? null)) patch.recurrence = repeat;
    const remindIso = remindAt ? remindAt.toISOString() : null;
    if (remindIso !== (shown.remindAt ? new Date(shown.remindAt).toISOString() : null)) {
      if (remindAt && remindAt <= new Date()) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return setError("Pick a reminder time in the future");
      }
      patch.remindAt = remindIso;
      if (remindAt) void askPermission();
    }
    if (Object.keys(patch).length) {
      outbox.editTask(base, patch);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    onClose();
  }

  const due = dueKey ? deadlineLabel(dueDateForDay(dueKey)) : null;
  const summary = dateDraftSummary({ dueKey, remindAt, repeat });

  return (
    <Sheet visible={!!row} onClose={onClose}>
      <TextInput
        style={[ui.input, s.title]}
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          setError(null);
        }}
        maxLength={300}
        multiline
        accessibilityLabel="Task title"
      />

      <Text style={ui.section}>STATUS</Text>
      <View style={s.row}>
        {STATUSES.map((o) => (
          <Chip key={o.value} label={o.label} selected={status === o.value} onPress={() => setStatus(o.value)} />
        ))}
      </View>

      <Text style={ui.section}>PRIORITY</Text>
      <View style={s.row}>
        {PRIORITIES.map((o) => (
          <Chip key={o.value} label={o.label} dot={colors.prio[o.value]} selected={priority === o.value} onPress={() => setPriority(o.value)} />
        ))}
      </View>

      <Text style={ui.section}>DATE</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={summary ? `Date: ${summary}. Change` : "Set a date"}
        onPress={() => setDateOpen(true)}
        style={({ pressed }) => [s.date, { alignSelf: "flex-start", marginBottom: space.sm }, pressed && { backgroundColor: colors.cardPressed }]}
      >
        <Ionicons name="calendar-outline" size={16} color={due?.tone === "overdue" ? colors.destructive : colors.foreground} />
        <Text style={[s.dateText, !summary && { color: colors.muted }, due?.tone === "overdue" && { color: colors.destructive }]}>
          {summary ?? "No date"}
        </Text>
        {remindAt ? <Ionicons name="notifications" size={14} color={colors.brand} /> : null}
        {repeat ? <Ionicons name="repeat" size={14} color={colors.muted} /> : null}
      </Pressable>
      <DateSheet
        visible={dateOpen}
        value={{ dueKey, remindAt, repeat }}
        onClose={() => setDateOpen(false)}
        onDone={(v) => {
          setDueKey(v.dueKey);
          setRemindAt(v.remindAt);
          setRepeat(v.repeat);
          setError(null);
          setDateOpen(false);
        }}
      />

      {error ? <Text style={ui.error}>{error}</Text> : null}
      <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button label="Cancel" tone="plain" onPress={onClose} />
        </View>
        <View style={{ flex: 2 }}>
          <Button label="Save" onPress={save} />
        </View>
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 18, fontWeight: "600", paddingVertical: space.sm, marginBottom: space.sm },
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginBottom: space.sm },
  date: {
    minHeight: 40,
    paddingHorizontal: space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.03)",
    borderColor: colors.border,
    borderWidth: 1,
  },
  dateText: { color: colors.foreground, fontSize: 15 },
});
