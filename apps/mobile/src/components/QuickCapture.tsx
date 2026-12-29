import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type LayoutChangeEvent } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import type { InboxType } from "@mogoj/shared";
import { useOutbox } from "../lib/outboxContext";
import { fillFromDictation } from "../lib/capture";
import { dayKey, dueDateForDay } from "../lib/deadline";
import { useDictation } from "../lib/dictation";
import type { Entity } from "../lib/outbox";
import { colors, motion, radius, space, surfaces } from "../lib/theme";
import { clearUnsentCapture, unsentCapture } from "../lib/unsentCapture";
import { captureMenu, PastTime, priorityLabel, useCaptureText } from "./CaptureText";
import { DateSheet } from "./DateSheet";
import { EntityIcon } from "./EntityIcon";

type IconName = keyof typeof Ionicons.glyphMap;

const TYPES: { value: InboxType; label: string; icon: IconName }[] = [
  { value: "task", label: "Task", icon: "checkbox-outline" },
  { value: "idea", label: "Idea", icon: "bulb-outline" },
  { value: "note", label: "Note", icon: "document-text-outline" },
  { value: "project", label: "Project", icon: "folder-outline" },
];

const CREATE_ACTIONS: { entity: Entity; label: string; icon: IconName }[] = [
  { entity: "task", label: "Add task", icon: "checkbox-outline" },
  { entity: "project", label: "Add project", icon: "folder-outline" },
  { entity: "resource", label: "Add resource", icon: "document-text-outline" },
];

/** "Save as" picker: the highlight slides between options (the web's layoutId pill). */
function TypePicker({ value, onChange }: { value: InboxType; onChange: (t: InboxType) => void }) {
  const [width, setWidth] = useState(0);
  const index = TYPES.findIndex((t) => t.value === value);
  const x = useSharedValue(0);
  const slot = width / TYPES.length;
  useEffect(() => {
    x.value = withTiming(index * slot, { duration: motion.slow, easing: motion.ease });
  }, [index, slot, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Save as"
      style={styles.picker}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width - 8)}
    >
      {width > 0 ? <Animated.View pointerEvents="none" style={[styles.pickerPill, { width: slot }, pill]} /> : null}
      {TYPES.map((t) => {
        const on = t.value === value;
        return (
          <Pressable
            key={t.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => {
              void Haptics.selectionAsync();
              onChange(t.value);
            }}
            style={styles.pickerOption}
          >
            <Ionicons name={t.icon} size={16} color={on ? colors.foreground : colors.muted} />
            <Text style={[styles.pickerText, on && { color: colors.foreground }]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A toolbar button. Once set it takes its value's colour; only the date also shows its value, the rest is in the text. */
function Tool({
  icon,
  name,
  value,
  color,
  open,
  onPress,
  children,
}: {
  icon: ReactNode | IconName;
  name: string;
  value?: string | null;
  color?: string;
  open?: boolean;
  onPress: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${name}: ${value}. Change` : name}
      accessibilityState={{ expanded: open }}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [styles.tool, (pressed || open) && { backgroundColor: colors.cardPressed }]}
    >
      {typeof icon === "string" ? <Ionicons name={icon as IconName} size={22} color={color ?? colors.muted} /> : icon}
      {children}
    </Pressable>
  );
}

/**
 * Quick Capture's card: title, description and one row of tools. Dates, !priority, @project and #area
 * can be typed or set from the tools, which edit the same text. Saved offline-first through the outbox.
 */
export function CaptureComposer({
  ready,
  onSaved,
  onCreate,
  onOpenInbox,
}: {
  /** The window it sits in is up: Android ignores a focus before that */
  ready: boolean;
  onSaved: () => void;
  /** Left out by the floating capture screen, which has no app around it to open a form in. */
  onCreate?: (entity: Entity) => void;
  onOpenInbox: () => void;
}) {
  const outbox = useOutbox();
  const capture = useCaptureText(unsentCapture.current.draft);
  const { read, areas, projects } = capture;
  const [description, setDescription] = useState(unsentCapture.current.description);
  const [type, setType] = useState<InboxType>(unsentCapture.current.type);
  const [more, setMore] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const descRef = useRef<ComponentRef<typeof TextInput>>(null);
  const saved = useRef(false);
  const dictation = useDictation((heard) => {
    const next = fillFromDictation({ title: capture.text, description }, heard);
    if (next.title !== capture.text) capture.setText(next.title);
    setDescription(next.description);
  }, setMicError);

  useEffect(() => {
    if (!saved.current) unsentCapture.current = { draft: capture.draft, description, type };
  }, [capture.draft, description, type]);

  const { ref } = capture.field;
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => ref.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [ready, ref]);

  function openMenu(char: "!" | "@" | "#") {
    setMore(false);
    capture.toggleMenu(char);
  }

  function save() {
    const item = capture.input(type, description);
    if (!item) return;
    saved.current = true;
    clearUnsentCapture();
    // The floating capture screen closes right away, so it can't wait for a permission prompt
    outbox.capture(item, Boolean(onCreate));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onSaved();
  }

  function closeDate() {
    setDateOpen(false);
    // The keyboard can only come back once the sheet's window is gone
    setTimeout(() => ref.current?.focus(), motion.slow + 80);
  }

  const menu = captureMenu(capture);
  const canSave = read.title.length > 0;
  const project = projects.find((p) => p.id === read.project?.id);
  const area = areas.find((a) => a.id === read.areaId);
  const { date } = read;
  const typeOption = TYPES.find((t) => t.value === type)!;

  return (
    <View style={styles.composer}>
      <TextInput
        {...capture.field}
        multiline
        submitBehavior="submit"
        returnKeyType="next"
        onSubmitEditing={() => descRef.current?.focus()}
        placeholder={dictation.listening && !capture.text ? "Listening…" : "Try “Call mum tomorrow 2pm”"}
        placeholderTextColor={colors.muted}
        accessibilityLabel="What would you like to capture?"
        style={styles.title}
      />
      {read.timePast ? (
        <View style={styles.notice}>
          <PastTime capture={capture} />
        </View>
      ) : null}
      {/* The menus take the description's place, so the card stays clear of the keyboard */}
      {menu ? (
        <View style={styles.inset}>{menu}</View>
      ) : more ? (
        <View style={[styles.inset, { gap: 2 }]}>
          <TypePicker
            value={type}
            onChange={(t) => {
              setType(t);
              setMore(false);
            }}
          />
          {onCreate ? CREATE_ACTIONS.map((a) => <MoreRow key={a.entity} icon={a.icon} label={a.label} onPress={() => onCreate(a.entity)} />) : null}
          <MoreRow icon="file-tray-outline" label="Open Inbox" onPress={onOpenInbox} />
        </View>
      ) : (
        <TextInput
          ref={descRef}
          value={description}
          onChangeText={setDescription}
          placeholder={dictation.listening && capture.text ? "Listening…" : "Description"}
          placeholderTextColor={colors.muted}
          multiline
          cursorColor={colors.brand}
          selectionHandleColor={colors.brand}
          accessibilityLabel="Description"
          style={styles.description}
        />
      )}
      {micError ? <Text style={styles.micError}>{micError}</Text> : null}

      <View style={styles.toolbar}>
        <View style={{ flex: 1 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" contentContainerStyle={styles.tools}>
            <Tool
              icon={date?.remindAt ? "alarm-outline" : "calendar-outline"}
              name="Date"
              value={capture.dateLabel}
              color={date ? colors.brand : undefined}
              onPress={() => {
                Keyboard.dismiss();
                setDateOpen(true);
              }}
            >
              {capture.dateLabel ? (
                <Text style={styles.dateText} numberOfLines={1}>
                  {capture.dateLabel}
                </Text>
              ) : null}
            </Tool>
            {capture.dateLabel ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove date"
                onPress={() => {
                  void Haptics.selectionAsync();
                  capture.removeDate();
                }}
                style={({ pressed }) => [styles.removeDate, pressed && { opacity: 0.5 }]}
              >
                <Ionicons name="close" size={16} color={colors.muted} />
              </Pressable>
            ) : null}
            <Tool
              icon={read.priority ? "flag" : "flag-outline"}
              name="Priority"
              value={read.priority && priorityLabel(read.priority)}
              color={read.priority ? colors.prio[read.priority] : undefined}
              open={capture.trigger?.char === "!"}
              onPress={() => openMenu("!")}
            />
            <Tool
              icon={project ? <EntityIcon icon={project.icon} color={project.color} size={20} /> : "folder-outline"}
              name="Project"
              value={project?.name}
              open={capture.trigger?.char === "@"}
              onPress={() => openMenu("@")}
            />
            {/* With a project the area comes from it */}
            {project ? null : (
              <Tool
                icon={area ? <EntityIcon icon={area.icon} color={area.color} size={20} /> : "compass-outline"}
                name="Area"
                value={area?.name}
                open={capture.trigger?.char === "#"}
                onPress={() => openMenu("#")}
              />
            )}
            <Tool
              icon={type === "task" ? "ellipsis-horizontal" : typeOption.icon}
              name="More"
              value={type === "task" ? null : `Save as ${typeOption.label.toLowerCase()}`}
              color={type === "task" ? undefined : colors.brand}
              open={more}
              onPress={() => {
                // The list takes the description's place; hand its focus on so the keyboard stays up
                if (descRef.current?.isFocused()) ref.current?.focus();
                setMore((m) => !m);
              }}
            />
            {dictation.supported ? (
              <Tool
                icon={dictation.listening ? "mic" : "mic-outline"}
                name={dictation.listening ? "Stop dictation" : "Dictate"}
                color={dictation.listening ? colors.brand : undefined}
                open={dictation.listening}
                onPress={() => {
                  setMicError(null);
                  void dictation.toggle();
                }}
              />
            ) : null}
          </ScrollView>
          <LinearGradient
            pointerEvents="none"
            colors={["rgba(24,27,34,0)", colors.overlay]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.toolsEdge}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save to Inbox"
          accessibilityState={{ disabled: !canSave }}
          disabled={!canSave}
          hitSlop={4}
          onPress={save}
          style={({ pressed }) => [styles.send, !canSave && styles.sendOff, pressed && { transform: [{ scale: 0.94 }] }]}
        >
          <Ionicons name="arrow-up" size={22} color={canSave ? colors.background : colors.muted} />
        </Pressable>
      </View>

      <DateSheet
        visible={dateOpen}
        value={{
          dueKey: date?.dueDate ? dayKey(date.dueDate) : null,
          remindAt: date?.remindAt ? new Date(date.remindAt) : null,
          repeat: date?.recurrence ?? null,
        }}
        onClose={closeDate}
        onDone={(v) => {
          capture.setDate({
            dueDate: v.dueKey ? dueDateForDay(v.dueKey) : null,
            remindAt: v.remindAt?.toISOString() ?? null,
            recurrence: v.repeat,
          });
          closeDate();
        }}
      />
    </View>
  );
}

function MoreRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [styles.moreRow, pressed && { backgroundColor: colors.cardPressed }]}
    >
      <Ionicons name={icon} size={18} color={colors.muted} />
      <Text style={styles.moreText}>{label}</Text>
    </Pressable>
  );
}

/** The faint light along the top of the card. */
export function CaptureSheen() {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={["rgba(255,255,255,0.06)", "rgba(255,255,255,0)"]}
      style={[StyleSheet.absoluteFill, { bottom: "60%" }]}
    />
  );
}

/** The floating capture box: the card at the top of the screen, over whatever app is open. */
export function QuickCaptureDialog({ visible, onClose, onOpenInbox }: { visible: boolean; onClose: () => void; onOpenInbox: () => void }) {
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const [shown, setShown] = useState(false);
  const show = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      show.value = withTiming(1, { duration: motion.base + 60, easing: motion.ease });
    } else {
      show.value = withTiming(0, { duration: motion.base, easing: motion.ease }, (done) => {
        if (done) scheduleOnRN(setMounted, false);
      });
    }
  }, [visible, show]);

  const backdrop = useAnimatedStyle(() => ({ opacity: show.value }));
  const card = useAnimatedStyle(() => ({
    opacity: show.value,
    transform: [{ translateY: (1 - show.value) * -16 }, { scale: 0.97 + show.value * 0.03 }],
  }));

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onShow={() => setShown(true)}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close quick capture" />
      </Animated.View>
      <Animated.View style={[styles.card, { top: insets.top + space.md }, card]}>
        <CaptureSheen />
        <CaptureComposer
          ready={shown}
          onSaved={onClose}
          onOpenInbox={() => {
            onClose();
            onOpenInbox();
          }}
        />
      </Animated.View>
    </Modal>
  );
}

/** Plain depth instead of the overlay glow: the highlighted text is the only blue that should stand out. */
export const captureShadow = { boxShadow: "inset 0 1px 0 rgba(255,255,255,0.1), 0 12px 40px rgba(0,0,0,0.5)" };

const styles = StyleSheet.create({
  backdrop: { backgroundColor: "rgba(0,0,0,0.55)" },
  card: { ...surfaces.overlay, ...captureShadow, position: "absolute", left: 12, right: 12, borderRadius: radius.lg, overflow: "hidden" },
  composer: { paddingTop: space.lg, paddingBottom: space.sm, gap: space.sm },
  title: {
    color: colors.foreground,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "500",
    paddingHorizontal: space.lg + 2,
    paddingVertical: 0,
    maxHeight: 78,
    textAlignVertical: "top",
  },
  description: {
    color: colors.foreground,
    fontSize: 15,
    lineHeight: 22,
    paddingHorizontal: space.lg + 2,
    paddingVertical: 0,
    minHeight: 48,
    maxHeight: 110,
    textAlignVertical: "top",
  },
  inset: { marginHorizontal: space.md },
  moreRow: { flexDirection: "row", alignItems: "center", gap: space.md, height: 44, paddingHorizontal: space.md, borderRadius: radius.sm },
  moreText: { color: colors.foreground, fontSize: 15, fontWeight: "500" },
  picker: {
    flexDirection: "row",
    padding: 4,
    marginBottom: 4,
    borderRadius: radius.pill,
    backgroundColor: "rgba(0,0,0,0.25)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  pickerPill: { position: "absolute", top: 4, bottom: 4, left: 4, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.1)" },
  pickerOption: { flex: 1, height: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  pickerText: { color: colors.muted, fontSize: 13, fontWeight: "500" },
  toolbar: { flexDirection: "row", alignItems: "center", paddingLeft: space.sm, paddingRight: space.md },
  tools: { alignItems: "center", paddingRight: 24 },
  /** More tools than fit: they fade out toward the send button, and scroll */
  toolsEdge: { position: "absolute", top: 0, bottom: 0, right: 0, width: 20 },
  tool: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minWidth: 44,
    height: 48,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
  },
  dateText: { color: colors.brand, fontSize: 14, fontWeight: "500", maxWidth: 190 },
  removeDate: { width: 36, height: 48, marginLeft: -10, marginRight: -4, alignItems: "center", justifyContent: "center" },
  notice: { paddingHorizontal: space.lg + 2 },
  micError: { color: colors.destructive, fontSize: 13, paddingHorizontal: space.lg + 2 },
  send: { width: 44, height: 44, marginLeft: 4, borderRadius: 22, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  sendOff: { backgroundColor: "rgba(255,255,255,0.08)" },
});
