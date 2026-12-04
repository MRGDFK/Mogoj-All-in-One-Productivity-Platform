import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  REPEAT_PRESETS,
  monthGrid,
  moveReminder,
  readNotificationPrefs,
  recurrenceLabel,
  reminderAt,
  reminderPreset,
  repeatPresetKey,
  ruleForPreset,
  shiftMonth,
  type Recurrence,
  type ReminderPreset,
} from "@mogoj/shared";
import { localDayKey } from "../lib/deadline";
import { useSession } from "../lib/session";
import { colors, radius, space } from "../lib/theme";
import { Chip } from "./ui";
import { Sheet } from "./Sheet";

export interface DateDraft {
  /** yyyy-MM-dd */
  dueKey: string | null;
  remindAt: Date | null;
  repeat: Recurrence | null;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const keyDate = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
};
const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const hhmmText = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return time(new Date(2000, 0, 1, h, m));
};

/** "Tue, 8 Dec · 9:00 AM · Weekly", or null when nothing is set. */
export function dateDraftSummary(v: DateDraft): string | null {
  const parts = [
    v.dueKey &&
      keyDate(v.dueKey).toLocaleDateString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
      }),
    v.remindAt &&
      (v.dueKey
        ? time(v.remindAt)
        : `${v.remindAt.toLocaleDateString(undefined, { day: "numeric", month: "short" })} ${time(v.remindAt)}`),
    v.repeat && recurrenceLabel(v.repeat),
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/**
 * The task's one date field, as a sheet: a month grid (today ringed, the picked day filled) with Reminder and Repeat
 * underneath. Edits are a draft until ✓; ✕ or a swipe down drops them. `dateOnly` hides the rows (create sheet).
 */
export function DateSheet({
  visible,
  value,
  onDone,
  onClose,
  dateOnly,
}: {
  visible: boolean;
  value: DateDraft;
  onDone: (v: DateDraft) => void;
  onClose: () => void;
  dateOnly?: boolean;
}) {
  const { user } = useSession();
  const hhmm = readNotificationPrefs(user?.preferences).reminderTime;
  const today = localDayKey();
  const [draft, setDraft] = useState(value);
  const [view, setView] = useState({ year: 2000, month: 0 });
  const [open, setOpen] = useState<"reminder" | "repeat" | null>(null);
  const [iosCustom, setIosCustom] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(value);
    const [y, m] = (value.dueKey ?? localDayKey()).split("-").map(Number);
    setView({ year: y!, month: m! - 1 });
    setOpen(null);
    setIosCustom(false);
    // Reset only when the sheet opens; `value` is a fresh object on every parent render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const preset: ReminderPreset = reminderPreset(
    draft.dueKey,
    draft.remindAt?.toISOString() ?? null,
    hhmm,
  );

  function pickDay(key: string) {
    void Haptics.selectionAsync();
    setDraft((d) => {
      const moved = moveReminder(d.dueKey, key, d.remindAt?.toISOString() ?? null);
      return { ...d, dueKey: key, remindAt: moved ? new Date(moved) : null };
    });
  }

  function pickPreset(p: ReminderPreset) {
    if (p === "custom") return pickCustom();
    setIosCustom(false);
    setDraft((d) => ({
      ...d,
      remindAt: p === "none" || !d.dueKey ? null : reminderAt(d.dueKey, p, hhmm),
    }));
  }

  // Custom: the native date then time pickers, from the current reminder or the picked day at the default time.
  function pickCustom() {
    const start =
      draft.remindAt ??
      (draft.dueKey ? reminderAt(draft.dueKey, "onDay", hhmm) : new Date(Date.now() + 3_600_000));
    if (Platform.OS !== "android") {
      setDraft((d) => ({ ...d, remindAt: start }));
      return setIosCustom(true);
    }
    DateTimePickerAndroid.open({
      value: start,
      mode: "date",
      onChange: (e, day) => {
        if (e.type !== "set" || !day) return;
        DateTimePickerAndroid.open({
          value: start,
          mode: "time",
          onChange: (e2, t) => {
            if (e2.type !== "set" || !t) return;
            const at = new Date(day);
            at.setHours(t.getHours(), t.getMinutes(), 0, 0);
            setDraft((d) => ({ ...d, remindAt: at }));
          },
        });
      },
    });
  }

  const reminderValue =
    preset === "none"
      ? "None"
      : preset === "custom" && draft.remindAt
        ? dateDraftSummary({ dueKey: null, remindAt: draft.remindAt, repeat: null })!
        : `${preset === "onDay" ? "On the day" : "1 day early"} (${hhmmText(hhmm)})`;

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={s.header}>
        <RoundButton icon="close" label="Cancel" onPress={onClose} />
        <Text style={s.heading}>Date</Text>
        <RoundButton
          icon="checkmark"
          label="Save date"
          tone="brand"
          onPress={() => onDone(draft)}
        />
      </View>

      <View style={s.monthRow}>
        <Text style={s.month} accessibilityLiveRegion="polite">
          {new Date(view.year, view.month, 1).toLocaleDateString(undefined, {
            month: "long",
            year: "numeric",
          })}
        </Text>
        <RoundButton
          icon="chevron-back"
          label="Previous month"
          onPress={() => setView((v) => shiftMonth(v.year, v.month, -1))}
        />
        <RoundButton
          icon="chevron-forward"
          label="Next month"
          onPress={() => setView((v) => shiftMonth(v.year, v.month, 1))}
        />
      </View>

      <View style={s.grid}>
        {WEEKDAYS.map((d) => (
          <Text key={d} style={s.weekday} importantForAccessibility="no">
            {d}
          </Text>
        ))}
        {monthGrid(view.year, view.month).map((c) => {
          const sel = c.key === draft.dueKey;
          const isToday = c.key === today;
          return (
            <Pressable
              key={c.key}
              onPress={() => pickDay(c.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={
                keyDate(c.key).toLocaleDateString(undefined, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                }) + (isToday ? ", today" : "")
              }
              style={s.cell}
            >
              {({ pressed }) => (
                <View
                  style={[
                    s.day,
                    isToday && !sel && s.today,
                    sel && s.selected,
                    pressed && !sel && { backgroundColor: colors.cardPressed },
                  ]}
                >
                  <Text
                    style={[
                      s.dayText,
                      !c.inMonth && s.outside,
                      isToday && !sel && s.todayText,
                      sel && s.selectedText,
                    ]}
                  >
                    {c.day}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      {!dateOnly ? (
        <View style={s.well}>
          <Row
            icon="alarm-outline"
            label="Reminder"
            value={reminderValue}
            active={!!draft.remindAt}
            expanded={open === "reminder"}
            onPress={() => setOpen(open === "reminder" ? null : "reminder")}
            onClear={draft.remindAt ? () => pickPreset("none") : undefined}
          />
          {open === "reminder" ? (
            <View style={s.options}>
              <Chip label="None" selected={preset === "none"} onPress={() => pickPreset("none")} />
              {draft.dueKey ? (
                <>
                  <Chip
                    label={`On the day (${hhmmText(hhmm)})`}
                    selected={preset === "onDay"}
                    onPress={() => pickPreset("onDay")}
                  />
                  <Chip
                    label={`1 day early (${hhmmText(hhmm)})`}
                    selected={preset === "dayBefore"}
                    onPress={() => pickPreset("dayBefore")}
                  />
                </>
              ) : null}
              <Chip
                label="Custom time…"
                selected={preset === "custom"}
                onPress={() => pickPreset("custom")}
              />
            </View>
          ) : null}
          {iosCustom && draft.remindAt ? (
            <DateTimePicker
              value={draft.remindAt}
              mode="datetime"
              display="inline"
              themeVariant="dark"
              onChange={(_, d) => d && setDraft((x) => ({ ...x, remindAt: d }))}
            />
          ) : null}
          <View style={s.divider} />
          <Row
            icon="repeat"
            label="Repeat"
            value={draft.repeat ? recurrenceLabel(draft.repeat) : "None"}
            active={false}
            expanded={open === "repeat"}
            onPress={() => setOpen(open === "repeat" ? null : "repeat")}
          />
          {open === "repeat" ? (
            <View style={s.options}>
              <Chip
                label="Never"
                selected={!draft.repeat}
                onPress={() => setDraft((d) => ({ ...d, repeat: null }))}
              />
              {REPEAT_PRESETS.map((p) => (
                <Chip
                  key={p.key}
                  label={p.label}
                  selected={repeatPresetKey(draft.repeat) === p.key}
                  onPress={() =>
                    setDraft((d) => ({ ...d, repeat: ruleForPreset(p.key, d.repeat?.basis) }))
                  }
                />
              ))}
              {draft.repeat ? (
                <Chip
                  label="Count from when it's done"
                  icon={
                    <Ionicons
                      name="checkmark-done"
                      size={15}
                      color={draft.repeat.basis === "done" ? colors.foreground : colors.muted}
                    />
                  }
                  selected={draft.repeat.basis === "done"}
                  onPress={() =>
                    setDraft((d) =>
                      d.repeat
                        ? {
                            ...d,
                            repeat: {
                              ...d.repeat,
                              basis: d.repeat.basis === "done" ? "due" : "done",
                            },
                          }
                        : d,
                    )
                  }
                />
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => onDone({ dueKey: null, remindAt: null, repeat: null })}
        style={({ pressed }) => [s.clearAll, pressed && { opacity: 0.6 }]}
      >
        <Text style={s.clearText}>Clear</Text>
      </Pressable>
    </Sheet>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
  tone,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  tone?: "brand";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        s.round,
        tone === "brand" && s.roundBrand,
        pressed && { transform: [{ scale: 0.94 }] },
      ]}
    >
      <Ionicons name={icon} size={20} color={tone === "brand" ? colors.brand : colors.foreground} />
    </Pressable>
  );
}

function Row({
  icon,
  label,
  value,
  active,
  expanded,
  onPress,
  onClear,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  active: boolean;
  expanded: boolean;
  onPress: () => void;
  onClear?: () => void;
}) {
  return (
    <View style={s.rowWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${label}: ${value}`}
        onPress={onPress}
        style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.cardPressed }]}
      >
        <Ionicons name={icon} size={20} color={active ? colors.brand : colors.muted} />
        <Text style={[s.rowLabel, active && { color: colors.brand }]}>{label}</Text>
        <Text style={[s.rowValue, active && { color: colors.brand }]} numberOfLines={1}>
          {value}
        </Text>
        {!onClear ? (
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-forward"}
            size={16}
            color={colors.muted}
          />
        ) : null}
      </Pressable>
      {onClear ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${label.toLowerCase()}`}
          onPress={onClear}
          hitSlop={8}
          style={s.rowClear}
        >
          <Ionicons name="close" size={18} color={colors.brand} />
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: space.md, marginBottom: space.md },
  heading: { flex: 1, color: colors.foreground, fontSize: 17, fontWeight: "600" },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.03)",
    borderColor: colors.border,
    borderWidth: 1,
  },
  roundBrand: { backgroundColor: colors.brandSoft, borderColor: "rgba(124,156,255,0.4)" },
  monthRow: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.sm },
  month: { flex: 1, color: colors.foreground, fontSize: 20, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", marginBottom: space.md },
  weekday: {
    width: `${100 / 7}%`,
    textAlign: "center",
    color: colors.muted,
    fontSize: 12,
    paddingBottom: space.sm,
  },
  cell: { width: `${100 / 7}%`, height: 46, alignItems: "center", justifyContent: "center" },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  today: { borderWidth: 1.5, borderColor: colors.brand },
  selected: { backgroundColor: colors.brand, boxShadow: "0 2px 10px rgba(124,156,255,0.35)" },
  dayText: { color: colors.foreground, fontSize: 16, fontVariant: ["tabular-nums"] },
  outside: { color: "rgba(139,143,153,0.45)" },
  todayText: { color: colors.brand, fontWeight: "700" },
  selectedText: { color: colors.background, fontWeight: "700" },
  well: {
    borderRadius: radius.lg,
    backgroundColor: colors.well,
    borderColor: colors.border,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: space.sm,
  },
  rowWrap: { flexDirection: "row", alignItems: "center" },
  row: {
    flex: 1,
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
  },
  rowLabel: { color: colors.foreground, fontSize: 16 },
  rowValue: { flex: 1, textAlign: "right", color: colors.muted, fontSize: 15 },
  rowClear: {
    width: 44,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -space.md,
  },
  options: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.hairline,
    marginHorizontal: space.lg,
  },
  clearAll: { alignSelf: "center", paddingHorizontal: space.lg, paddingVertical: space.md },
  clearText: { color: colors.destructive, fontSize: 16, fontWeight: "600" },
});
