import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, Text, TextInput, View } from "react-native";
import Animated, { FadeInDown, FadeOut, LinearTransition } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import type { InboxType } from "@mogoj/shared";
import { useInboxRows, useOutbox } from "../../lib/outboxContext";
import type { InboxRow } from "../../lib/outbox";
import { colors, motion, radius, space } from "../../lib/theme";
import { Card, EmptyState, PressableCard, Screen, styles, useBottomInset } from "../../components/ui";
import { CaptureAssist, DetailsLine, useCaptureText } from "../../components/CaptureText";
import { ProcessSheet } from "../../components/ProcessSheet";
import { OfflineMarker } from "../../components/TabBar";

const TYPE_ICON: Record<InboxType, keyof typeof Ionicons.glyphMap> = {
  task: "checkbox-outline",
  idea: "bulb-outline",
  note: "document-text-outline",
  project: "folder-outline",
};

export default function Inbox() {
  const outbox = useOutbox();
  const bottom = useBottomInset();
  const capture = useCaptureText();
  const [refreshing, setRefreshing] = useState(false);
  const [processing, setProcessing] = useState<InboxRow | null>(null);

  const { query: inbox, rows } = useInboxRows();
  const canAdd = capture.read.title.length > 0;

  function submit() {
    const item = capture.input("task");
    if (!item) return;
    outbox.capture(item, true);
    capture.reset();
  }

  async function refresh() {
    setRefreshing(true);
    await outbox.flush();
    await inbox.refetch();
    setRefreshing(false);
  }

  function onRowPress(row: InboxRow) {
    if (row.sync !== "failed" || !row.opId) return setProcessing(row);
    const opId = row.opId;
    const isCapture = opId === row.ref.clientId && !row.item;
    Alert.alert(isCapture ? "Couldn't sync this capture" : "Couldn't process this item", row.error ?? "The server rejected it.", [
      { text: isCapture ? "Discard" : "Keep in inbox", style: isCapture ? "destructive" : "cancel", onPress: () => outbox.discard(opId) },
      { text: "Try again", onPress: () => outbox.retry(opId) },
    ]);
  }

  return (
    <Screen title="Inbox" right={<OfflineMarker />}>
      <Card style={{ flexDirection: "row", alignItems: "center", gap: space.sm, padding: 6, paddingLeft: space.md, borderRadius: radius.lg }}>
        <TextInput
          style={{ flex: 1, color: colors.foreground, fontSize: 16, minHeight: 44 }}
          {...capture.field}
          placeholder="Capture anything…"
          placeholderTextColor={colors.muted}
          maxLength={300}
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={submit}
          accessibilityLabel="Capture to inbox"
        />
        <Pressable
          onPress={submit}
          disabled={!canAdd}
          accessibilityRole="button"
          accessibilityLabel="Add to inbox"
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: radius.pill,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: canAdd ? colors.brand : "rgba(255,255,255,0.06)",
            boxShadow: canAdd ? "0 0 22px -6px rgba(124,156,255,0.7)" : undefined,
            transform: [{ scale: pressed ? 0.94 : 1 }],
          })}
        >
          <Ionicons name="arrow-up" size={22} color={canAdd ? colors.background : colors.muted} />
        </Pressable>
      </Card>
      {capture.text ? (
        <View style={{ marginTop: space.sm }}>
          <CaptureAssist capture={capture} />
        </View>
      ) : null}

      <Animated.FlatList
        style={{ marginTop: space.lg, marginHorizontal: -space.lg }}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingBottom: bottom, flexGrow: 1 }}
        data={rows}
        keyExtractor={(r) => r.key}
        itemLayoutAnimation={LinearTransition.duration(motion.base).easing(motion.ease)}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor="#1a1d24" />}
        ListEmptyComponent={
          inbox.isPending ? (
            <ActivityIndicator color={colors.brand} style={{ marginTop: space.xl }} />
          ) : inbox.isError ? (
            <EmptyState title="Couldn't load your inbox" hint="Pull down to try again." />
          ) : (
            <EmptyState title="Inbox zero" hint="Tap + to capture anything. It syncs when you're online." />
          )
        }
        renderItem={({ item: row, index }) => (
          <Animated.View
            entering={FadeInDown.duration(motion.slow).easing(motion.ease).delay(Math.min(index, 8) * 30)}
            exiting={FadeOut.duration(motion.fast)}
          >
            <PressableCard onPress={() => onRowPress(row)} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <View style={rowStyles.icon}>
                <Ionicons name={TYPE_ICON[row.type]} size={18} color={colors.muted} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.text} numberOfLines={2}>
                  {row.title}
                </Text>
                <DetailsLine details={row.details} areas={capture.areas} projects={capture.projects} />
                {row.sync === "pending" ? (
                  <View style={rowStyles.meta}>
                    <Ionicons name="cloud-upload-outline" size={13} color={colors.muted} />
                    <Text style={styles.muted}>Waiting to sync</Text>
                  </View>
                ) : row.sync === "failed" ? (
                  <View style={rowStyles.meta}>
                    <Ionicons name="alert-circle-outline" size={13} color={colors.destructive} />
                    <Text style={[styles.error, { flex: 1 }]} numberOfLines={2}>
                      {`${row.error ?? "Couldn't sync"}. Tap for options`}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Ionicons name="chevron-forward" size={16} color="rgba(139,143,153,0.6)" />
            </PressableCard>
          </Animated.View>
        )}
      />
      <ProcessSheet row={processing} onClose={() => setProcessing(null)} />
    </Screen>
  );
}

const rowStyles = {
  icon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  meta: { flexDirection: "row", alignItems: "center", gap: 4 },
} as const;
