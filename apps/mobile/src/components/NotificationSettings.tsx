import { useState } from "react";
import { Alert, Linking, Platform, Pressable, Switch, Text, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { readNotificationPrefs, withNotificationPrefs, type NotificationPrefs } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { notificationsAvailable, requestNotificationPermission, sendTestNotification } from "../lib/notifications";
import { colors, radius, space } from "../lib/theme";
import { Card, styles } from "./ui";

const toDate = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date();
  d.setHours(h!, m!, 0, 0);
  return d;
};
const toHHMM = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const show = (hhmm: string) => toDate(hhmm).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/** Settings card: reminders on/off, morning summary and due-day reminder times. Saved in preferences.notifications. */
export function NotificationSettings() {
  const { user, savePreferences } = useSession();
  const prefs = readNotificationPrefs(user?.preferences);
  const [saving, setSaving] = useState(false);

  async function save(next: NotificationPrefs) {
    setSaving(true);
    try {
      await savePreferences((current) => withNotificationPrefs(current, next));
    } catch {
      Alert.alert("Couldn't save", "Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(enabled: boolean) {
    if (enabled && !(await requestNotificationPermission())) {
      Alert.alert("Notifications are blocked", "Allow notifications for Mogoj in your phone's settings to get reminders.", [
        { text: "Not now", style: "cancel" },
        { text: "Open settings", onPress: () => void Linking.openSettings() },
      ]);
      return;
    }
    await save({ ...prefs, enabled });
  }

  if (!notificationsAvailable()) {
    return (
      <Card style={{ gap: space.xs }}>
        <Text style={styles.section}>Notifications</Text>
        <Text style={styles.muted}>Reminders need the latest app build. Install the new version to turn them on.</Text>
      </Card>
    );
  }

  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.section}>Notifications</Text>
      <Row label="Reminders" hint="A morning summary and a nudge on each task's due day, even when the app is closed. Reminders you set on a task always show.">
        <Switch value={prefs.enabled} onValueChange={toggle} disabled={saving} trackColor={{ true: colors.brand }} accessibilityLabel="Reminders" />
      </Row>
      {prefs.enabled ? (
        <>
          <Row label="Morning summary" hint="What's due today and what's overdue.">
            <TimeButton value={prefs.digestTime} disabled={!prefs.digest} label="Morning summary time" onChange={(digestTime) => save({ ...prefs, digestTime })} />
            <Switch value={prefs.digest} onValueChange={(digest) => save({ ...prefs, digest })} trackColor={{ true: colors.brand }} accessibilityLabel="Morning summary" />
          </Row>
          <Row label="Due-day reminders" hint="One per task, on the day it's due.">
            <TimeButton value={prefs.reminderTime} disabled={!prefs.dueReminders} label="Due-day reminder time" onChange={(reminderTime) => save({ ...prefs, reminderTime })} />
            <Switch value={prefs.dueReminders} onValueChange={(dueReminders) => save({ ...prefs, dueReminders })} trackColor={{ true: colors.brand }} accessibilityLabel="Due-day reminders" />
          </Row>
          <Pressable accessibilityRole="button" onPress={() => void sendTestNotification()} hitSlop={6} style={{ alignSelf: "flex-start", minHeight: 40, justifyContent: "center" }}>
            <Text style={{ color: colors.brand, fontSize: 15, fontWeight: "600" }}>Send a test reminder</Text>
          </Pressable>
        </>
      ) : null}
    </Card>
  );
}

function Row({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.text}>{label}</Text>
        <Text style={styles.muted}>{hint}</Text>
      </View>
      {children}
    </View>
  );
}

function TimeButton({ value, disabled, label, onChange }: { value: string; disabled: boolean; label: string; onChange: (v: string) => void }) {
  if (Platform.OS !== "android") {
    return (
      <DateTimePicker value={toDate(value)} mode="time" display="compact" themeVariant="dark" disabled={disabled} onChange={(_, d) => d && onChange(toHHMM(d))} />
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${show(value)}`}
      disabled={disabled}
      onPress={() =>
        DateTimePickerAndroid.open({ value: toDate(value), mode: "time", onChange: (e, d) => e.type === "set" && d && onChange(toHHMM(d)) })
      }
      style={({ pressed }) => ({
        ...styles.input,
        minHeight: 40,
        justifyContent: "center",
        borderRadius: radius.sm,
        opacity: disabled ? 0.4 : 1,
        backgroundColor: pressed ? colors.cardPressed : styles.input.backgroundColor,
      })}
    >
      <Text style={{ color: colors.foreground, fontSize: 15, fontVariant: ["tabular-nums"] }}>{show(value)}</Text>
    </Pressable>
  );
}
