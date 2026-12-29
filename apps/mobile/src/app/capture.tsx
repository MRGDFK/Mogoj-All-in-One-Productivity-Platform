import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import type { InboxType } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { useOutbox } from "../lib/outboxContext";
import { appendHeard } from "../lib/capture";
import { useDictation } from "../lib/dictation";
import type { Entity } from "../lib/outbox";
import { colors, radius, space } from "../lib/theme";
import { Button, Card, PressableCard, styles } from "../components/ui";
import { TypePicker } from "../components/QuickCapture";
import { CaptureAssist, useCaptureText } from "../components/CaptureText";
import { CreateSheet } from "../components/CreateSheet";

const CREATE: { entity: Entity; label: string; hint: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { entity: "task", label: "Add task", hint: "With priority and a due date", icon: "checkbox-outline" },
  { entity: "project", label: "Add project", hint: "Inside one of your areas", icon: "folder-outline" },
  { entity: "resource", label: "Add resource", hint: "A note or a link", icon: "document-text-outline" },
];

/**
 * Full-screen Quick Capture behind the tab bar's +: the web's full dialog on the phone. One text box
 * (first line becomes the title), dictation, "Save as", and direct creates. Saves offline-first.
 */
export default function Capture() {
  const { status } = useSession();
  const outbox = useOutbox();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const capture = useCaptureText();
  const { text } = capture;
  const [type, setType] = useState<InboxType>("task");
  const [creating, setCreating] = useState<Entity | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const dictation = useDictation((heard) => capture.setText(appendHeard(text, heard)), setMicError);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  function save() {
    const item = capture.input(type);
    if (!item) return;
    outbox.capture(item, true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    close();
  }

  if (status === "signedOut") return <Redirect href="/login" />;
  const canSave = capture.read.title.length > 0;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.md }]}>
      <LinearGradient colors={[colors.backgroundTop, colors.background]} locations={[0, 0.55]} style={StyleSheet.absoluteFill} />

      <View style={s.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={8} style={({ pressed }) => [s.round, pressed && { backgroundColor: colors.cardPressed }]}>
          <Ionicons name="close" size={22} color={colors.foreground} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 4 }}>
          <Text style={styles.title} accessibilityRole="header">
            Quick Capture
          </Text>
          <Text style={styles.muted}>Capture anything. It lands in your Inbox.</Text>
        </View>

        <Card style={{ gap: space.md }}>
          <Text style={[styles.text, { fontWeight: "600", fontSize: 15 }]}>What&apos;s on your mind?</Text>
          <View style={s.well}>
            <TextInput
              autoFocus
              {...capture.field}
              multiline
              placeholder={dictation.listening && !text ? "Listening…" : "A thought, task or link. The first line becomes the title."}
              placeholderTextColor={colors.muted}
              accessibilityLabel="What's on your mind?"
              style={s.input}
            />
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
                style={({ pressed }) => [s.mic, dictation.listening && s.micOn, pressed && { transform: [{ scale: 0.94 }] }]}
              >
                <Ionicons name={dictation.listening ? "mic" : "mic-outline"} size={20} color={dictation.listening ? colors.foreground : colors.muted} />
              </Pressable>
            ) : null}
          </View>
          {micError ? <Text style={styles.error}>{micError}</Text> : null}
          <CaptureAssist capture={capture} />
          <View style={{ gap: space.sm }}>
            <Text style={styles.section}>Save as</Text>
            <TypePicker value={type} onChange={setType} />
          </View>
        </Card>

        <View style={{ gap: space.sm }}>
          <Text style={styles.section}>Or create directly</Text>
          {CREATE.map((c) => (
            <PressableCard key={c.entity} accessibilityRole="button" accessibilityLabel={c.label} onPress={() => setCreating(c.entity)} style={s.row}>
              <Ionicons name={c.icon} size={20} color={colors.foreground} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.text, { fontWeight: "600" }]}>{c.label}</Text>
                <Text style={styles.muted}>{c.hint}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.muted} />
            </PressableCard>
          ))}
          <PressableCard accessibilityRole="button" accessibilityLabel="Open Inbox" onPress={() => router.replace("/inbox")} style={s.row}>
            <Ionicons name="file-tray-outline" size={20} color={colors.foreground} />
            <Text style={[styles.text, { flex: 1, fontWeight: "600" }]}>Open Inbox</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.muted} />
          </PressableCard>
        </View>
      </ScrollView>

      {/* The window resizes for the keyboard, so Save stays just above it */}
      <View style={s.footer}>
        <Button label="Save to Inbox" onPress={save} disabled={!canSave} />
      </View>

      <CreateSheet entity={creating} onClose={() => setCreating(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  topBar: { flexDirection: "row", paddingHorizontal: space.md, minHeight: 44 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border, backgroundColor: "rgba(255,255,255,0.04)" },
  body: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xl, gap: space.lg },
  well: {
    minHeight: 140,
    borderRadius: radius.sm,
    backgroundColor: colors.well,
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: "inset 0 1px 2px rgba(0,0,0,0.4)",
    padding: space.md,
  },
  input: { flex: 1, color: colors.foreground, fontSize: 16, lineHeight: 23, textAlignVertical: "top", paddingRight: 52, minHeight: 112 },
  mic: {
    position: "absolute",
    right: space.sm,
    bottom: space.sm,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  micOn: { backgroundColor: colors.brandSoft, borderColor: "rgba(124,156,255,0.55)", boxShadow: "0 0 20px -4px rgba(124,156,255,0.7)" },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm },
});
