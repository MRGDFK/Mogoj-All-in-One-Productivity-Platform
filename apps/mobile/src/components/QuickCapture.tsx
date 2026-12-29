import { createContext, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View, type LayoutChangeEvent } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import type { InboxType } from "@mogoj/shared";
import { useOutbox } from "../lib/outboxContext";
import { fillFromDictation } from "../lib/capture";
import { useDictation } from "../lib/dictation";
import type { Entity } from "../lib/outbox";
import { CaptureAssist, useCaptureText } from "./CaptureText";
import { CreateSheet } from "./CreateSheet";
import { colors, motion, radius, space, surfaces } from "../lib/theme";

const TYPES: { value: InboxType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: "task", label: "Task", icon: "checkbox-outline" },
  { value: "idea", label: "Idea", icon: "bulb-outline" },
  { value: "note", label: "Note", icon: "document-text-outline" },
  { value: "project", label: "Project", icon: "folder-outline" },
];

const QuickCaptureContext = createContext<{ open(): void } | null>(null);

export function useQuickCapture() {
  const ctx = useContext(QuickCaptureContext);
  if (!ctx) throw new Error("useQuickCapture must be used inside QuickCaptureProvider");
  return ctx;
}

export function QuickCaptureProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [creating, setCreating] = useState<Entity | null>(null);
  const router = useRouter();
  return (
    <QuickCaptureContext.Provider value={{ open: () => setVisible(true) }}>
      {children}
      <QuickCaptureDialog
        visible={visible}
        onClose={() => setVisible(false)}
        onOpenInbox={() => router.navigate("/inbox")}
        onCreate={(entity) => {
          setVisible(false);
          // Let Quick Capture finish closing before the sheet opens (one modal at a time).
          setTimeout(() => setCreating(entity), motion.base + 60);
        }}
      />
      <CreateSheet entity={creating} onClose={() => setCreating(null)} />
    </QuickCaptureContext.Provider>
  );
}

/** "Save as" picker: the highlight slides between options (the web's layoutId pill). */
export function TypePicker({ value, onChange }: { value: InboxType; onChange: (t: InboxType) => void }) {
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

/**
 * The web's phone Quick Capture: a frosted card that drops in from the top (clear of the keyboard),
 * title + description, a "Save as" type, and send. Saved offline-first through the outbox.
 */
const CREATE_ACTIONS: { entity: Entity; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { entity: "task", label: "Task", icon: "checkbox-outline" },
  { entity: "project", label: "Project", icon: "folder-outline" },
  { entity: "resource", label: "Resource", icon: "document-text-outline" },
];

/** onCreate is left out by the floating capture screen, which has no app around it to open a sheet in. */
export function QuickCaptureDialog({
  visible,
  onClose,
  onCreate,
  onOpenInbox,
}: {
  visible: boolean;
  onClose: () => void;
  onCreate?: (entity: Entity) => void;
  onOpenInbox: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const insets = useSafeAreaInsets();
  const outbox = useOutbox();
  const titleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const descRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [mounted, setMounted] = useState(visible);
  const capture = useCaptureText();
  const title = capture.text;
  const [description, setDescription] = useState("");
  const [type, setType] = useState<InboxType>("task");
  const [micError, setMicError] = useState<string | null>(null);
  const dictation = useDictation(
    (heard) => {
      const next = fillFromDictation({ title, description }, heard);
      capture.setText(next.title);
      setDescription(next.description);
    },
    setMicError,
  );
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

  function reset() {
    capture.reset();
    setDescription("");
    setType("task");
  }

  function save() {
    const item = capture.input(type, description);
    if (!item) return;
    // The floating capture screen closes right away, so it can't wait for a permission prompt
    outbox.capture(item, Boolean(onCreate));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    reset();
    onClose();
  }

  const canSave = capture.read.title.length > 0;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={onClose}
      // Android drops autoFocus while the modal is still appearing; focus once it's shown so the keyboard opens.
      onShow={() => {
        setTimeout(() => titleRef.current?.focus(), 50);
      }}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close quick capture" />
      </Animated.View>
      <Animated.View style={[styles.card, { top: insets.top + space.md }, card]}>
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(255,255,255,0.06)", "rgba(255,255,255,0)"]}
          style={[StyleSheet.absoluteFill, { bottom: "60%" }]}
        />
        <TextInput
          ref={titleRef}
          autoFocus
          {...capture.field}
          placeholder={dictation.listening && !title ? "Listening…" : "What would you like to capture?"}
          placeholderTextColor={colors.muted}
          maxLength={300}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => descRef.current?.focus()}
          accessibilityLabel="What would you like to capture?"
          style={styles.title}
        />
        <CaptureAssist capture={capture} />
        <TextInput
          ref={descRef}
          value={description}
          onChangeText={setDescription}
          placeholder={dictation.listening && title ? "Listening…" : "Description"}
          placeholderTextColor={colors.muted}
          multiline
          accessibilityLabel="Description"
          style={styles.description}
        />
        <TypePicker value={type} onChange={setType} />
        {menu ? (
          <View style={styles.menu}>
            {(onCreate ? CREATE_ACTIONS : []).map((a) => (
              <Pressable
                key={a.entity}
                accessibilityRole="button"
                accessibilityLabel={`Add ${a.label.toLowerCase()}`}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setMenu(false);
                  onCreate?.(a.entity);
                }}
                style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.cardPressed }]}
              >
                <Ionicons name={a.icon} size={18} color={colors.foreground} />
                <Text style={styles.menuText}>{`Add ${a.label.toLowerCase()}`}</Text>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open Inbox"
              onPress={() => {
                setMenu(false);
                onClose();
                onOpenInbox();
              }}
              style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.cardPressed }]}
            >
              <Ionicons name="file-tray-outline" size={18} color={colors.foreground} />
              <Text style={styles.menuText}>Open Inbox</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={styles.toolbar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="More options"
            accessibilityState={{ expanded: menu }}
            onPress={() => setMenu((m) => !m)}
            style={({ pressed }) => [styles.tool, (pressed || menu) && { backgroundColor: colors.cardPressed }]}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.muted} />
            <Text style={styles.toolText}>More</Text>
          </Pressable>
          <View style={{ flex: 1 }} />
          {dictation.supported ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={dictation.listening ? "Stop dictation" : "Dictate"}
              accessibilityState={{ selected: dictation.listening }}
              onPress={() => {
                setMicError(null);
                void Haptics.selectionAsync();
                void dictation.toggle();
              }}
              style={({ pressed }) => [
                styles.mic,
                dictation.listening && styles.micOn,
                pressed && { transform: [{ scale: 0.94 }] },
              ]}
            >
              <Ionicons name={dictation.listening ? "mic" : "mic-outline"} size={20} color={dictation.listening ? colors.foreground : colors.muted} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save to Inbox"
            disabled={!canSave}
            onPress={save}
            style={({ pressed }) => [styles.send, !canSave && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.94 }] }]}
          >
            <Ionicons name="arrow-up" size={22} color={colors.background} />
          </Pressable>
        </View>
        {micError ? <Text style={styles.micError}>{micError}</Text> : null}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: "rgba(0,0,0,0.55)" },
  card: {
    ...surfaces.overlay,
    position: "absolute",
    left: 12,
    right: 12,
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.sm,
    overflow: "hidden",
  },
  title: { color: colors.foreground, fontSize: 19, fontWeight: "600", paddingHorizontal: space.sm, paddingTop: space.sm },
  description: {
    color: colors.foreground,
    fontSize: 15,
    lineHeight: 22,
    paddingHorizontal: space.sm,
    minHeight: 44,
    maxHeight: 128,
    textAlignVertical: "top",
  },
  picker: {
    flexDirection: "row",
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.03)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  pickerPill: {
    position: "absolute",
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.1)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
  },
  pickerOption: { flex: 1, height: 36, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  pickerText: { color: colors.muted, fontSize: 13, fontWeight: "500" },
  toolbar: { flexDirection: "row", alignItems: "center", marginTop: space.xs },
  tool: { flexDirection: "row", alignItems: "center", gap: 6, height: 40, paddingHorizontal: space.md, borderRadius: radius.pill },
  toolText: { color: colors.muted, fontSize: 14, fontWeight: "500" },
  menu: {
    borderRadius: radius.md,
    backgroundColor: "rgba(0,0,0,0.25)",
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 4,
  },
  menuItem: { flexDirection: "row", alignItems: "center", gap: space.md, height: 44, paddingHorizontal: space.md, borderRadius: radius.sm },
  menuText: { color: colors.foreground, fontSize: 15, fontWeight: "500" },
  mic: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: space.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  micOn: { backgroundColor: colors.brandSoft, borderColor: "rgba(124,156,255,0.55)", boxShadow: "0 0 20px -4px rgba(124,156,255,0.7)" },
  micError: { color: colors.destructive, fontSize: 13, paddingHorizontal: space.sm },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35), 0 0 24px -6px rgba(124,156,255,0.7)",
  },
});
