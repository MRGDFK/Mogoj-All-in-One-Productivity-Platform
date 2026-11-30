import { useEffect, useState } from "react";
import { Alert, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { REPEAT_PRESETS, recurrenceLabel, repeatPresetKey, ruleForPreset, type Recurrence, type Task } from "@mogoj/shared";
import { useOutbox } from "../lib/outboxContext";
import { dayKey, deadlineLabel, dueDateForDay, localDayKey } from "../lib/deadline";
import type { TaskPatch, TaskRow } from "../lib/outbox";
import { requestNotificationPermission } from "../lib/notifications";
import { colors, radius, space } from "../lib/theme";
import { Button, Chip, styles as ui } from "./ui";
import { Sheet } from "./Sheet";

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

// A yyyy-MM-dd key as a local Date, for the picker.
const keyToLocalDate = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
};

const remindText = (d: Date) =>
  `${d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · ${d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;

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
  const [iosPicker, setIosPicker] = useState(false);
  const [iosRemindPicker, setIosRemindPicker] = useState(false);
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
    setIosPicker(false);
    setIosRemindPicker(false);
    setError(null);
  }, [row, serverTask]);

  function pickDate() {
    const value = dueKey ? keyToLocalDate(dueKey) : new Date();
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value,
        mode: "date",
        onChange: (event, date) => {
          if (event.type === "set" && date) setDueKey(localDayKey(date));
        },
      });
    } else {
      setIosPicker((v) => !v);
    }
  }

  // Default: the due day (or today) at 9:00, or the next hour when that has passed.
  function remindDefault() {
    const d = dueKey ? keyToLocalDate(dueKey) : new Date();
    d.setHours(9, 0, 0, 0);
    if (d > new Date()) return d;
    const next = new Date();
    next.setHours(next.getHours() + 1, 0, 0, 0);
    return next;
  }

  function pickReminder() {
    const value = remindAt ?? remindDefault();
    setError(null);
    if (Platform.OS !== "android") {
      if (!remindAt) setRemindAt(value);
      return setIosRemindPicker((v) => !v);
    }
    DateTimePickerAndroid.open({
      value,
      mode: "date",
      onChange: (e, day) => {
        if (e.type !== "set" || !day) return;
        DateTimePickerAndroid.open({
          value,
          mode: "time",
          onChange: (e2, time) => {
            if (e2.type !== "set" || !time) return;
            const at = new Date(day);
            at.setHours(time.getHours(), time.getMinutes(), 0, 0);
            setRemindAt(at);
          },
        });
      },
    });
  }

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
  const dueText = dueKey
    ? `${keyToLocalDate(dueKey).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · ${due?.label}`
    : "No due date";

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

      <Text style={ui.section}>DUE DATE</Text>
      <View style={[s.row, { alignItems: "center" }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change due date"
          onPress={pickDate}
          style={({ pressed }) => [s.date, pressed && { backgroundColor: colors.cardPressed }]}
        >
          <Ionicons name="calendar-outline" size={16} color={due?.tone === "overdue" ? colors.destructive : colors.foreground} />
          <Text style={[s.dateText, due?.tone === "overdue" && { color: colors.destructive }]}>{dueText}</Text>
        </Pressable>
        {dueKey ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear due date" onPress={() => setDueKey(null)} style={s.clear}>
            <Ionicons name="close" size={18} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {iosPicker ? (
        <DateTimePicker
          value={dueKey ? keyToLocalDate(dueKey) : new Date()}
          mode="date"
          display="inline"
          themeVariant="dark"
          onChange={(_, date) => date && setDueKey(localDayKey(date))}
        />
      ) : null}

      <Text style={ui.section}>REMIND ME</Text>
      <View style={[s.row, { alignItems: "center" }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={remindAt ? `Reminder: ${remindText(remindAt)}. Change` : "Set a reminder"}
          onPress={pickReminder}
          style={({ pressed }) => [s.date, pressed && { backgroundColor: colors.cardPressed }]}
        >
          <Ionicons name={remindAt ? "notifications" : "notifications-outline"} size={16} color={remindAt ? colors.foreground : colors.muted} />
          <Text style={[s.dateText, !remindAt && { color: colors.muted }]}>{remindAt ? remindText(remindAt) : "No reminder"}</Text>
        </Pressable>
        {remindAt ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Remove reminder"
            onPress={() => {
              setRemindAt(null);
              setIosRemindPicker(false);
            }}
            style={s.clear}
          >
            <Ionicons name="close" size={18} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {iosRemindPicker && remindAt ? (
        <DateTimePicker value={remindAt} mode="datetime" display="inline" themeVariant="dark" onChange={(_, d) => d && setRemindAt(d)} />
      ) : null}

      <Text style={ui.section}>REPEAT</Text>
      <View style={s.row}>
        <Chip label="Never" selected={!repeat} onPress={() => setRepeat(null)} />
        {REPEAT_PRESETS.map((p) => (
          <Chip
            key={p.key}
            label={p.label}
            selected={repeatPresetKey(repeat) === p.key}
            onPress={() => setRepeat(ruleForPreset(p.key, repeat?.basis))}
          />
        ))}
        {repeat && repeatPresetKey(repeat) === "custom" ? <Chip label={recurrenceLabel(repeat)} selected onPress={() => {}} /> : null}
      </View>
      {repeat ? (
        <Chip
          label="Count from when it's done"
          icon={<Ionicons name="checkmark-done" size={15} color={repeat.basis === "done" ? colors.foreground : colors.muted} />}
          selected={repeat.basis === "done"}
          onPress={() => setRepeat({ ...repeat, basis: repeat.basis === "done" ? "due" : "done" })}
        />
      ) : null}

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
  clear: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
});
