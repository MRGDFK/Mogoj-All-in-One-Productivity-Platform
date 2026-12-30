import { useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Text, TextInput } from "../../components/Text";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { Icon, type IconName } from "../../components/Icon";
import type { InboxType } from "@mogoj/shared";
import { useInboxRows, useOutbox } from "../../lib/outboxContext";
import type { InboxRow } from "../../lib/outbox";
import { colors, motion, radius, space, type } from "../../lib/theme";
import { PanelRow, placeOf, SkeletonRows } from "../../components/list";
import { Card, EmptyState, Screen, useBottomInset } from "../../components/ui";
import { useRefresh } from "../../components/useRefresh";
import { CaptureAssist, DetailsLine, useCaptureText } from "../../components/CaptureText";
import { ProcessSheet } from "../../components/ProcessSheet";
import { OfflineMarker } from "../../components/TabBar";

const TYPE_ICON: Record<InboxType, IconName> = {
  task: "list-todo",
  idea: "lightbulb",
  note: "file-text",
  project: "folder-kanban",
};

export default function Inbox() {
  const outbox = useOutbox();
  const bottom = useBottomInset();
  const capture = useCaptureText();
  const refreshControl = useRefresh();
  const [processing, setProcessing] = useState<InboxRow | null>(null);

  const { query: inbox, rows } = useInboxRows();
  const canAdd = capture.read.title.length > 0;

  function submit() {
    const item = capture.input("task");
    if (!item) return;
    outbox.capture(item, true);
    capture.reset();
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
    <Screen title="Inbox" subtitle={rows.length ? `${rows.length} waiting to be sorted` : undefined} menu right={<OfflineMarker />}>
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
            backgroundColor: canAdd ? colors.primary : "rgba(255,255,255,0.06)",
            transform: [{ scale: pressed ? 0.94 : 1 }],
          })}
        >
          <Icon name="arrow-up" size={22} color={canAdd ? colors.background : colors.muted} />
        </Pressable>
      </Card>
      {capture.text ? (
        <View style={{ marginTop: space.sm }}>
          <CaptureAssist capture={capture} />
        </View>
      ) : null}

      <Animated.FlatList
        style={{ marginTop: space.lg, marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: bottom, flexGrow: 1 }}
        data={rows}
        keyExtractor={(r) => r.key}
        itemLayoutAnimation={LinearTransition.duration(motion.base).easing(motion.ease)}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        ListEmptyComponent={
          inbox.isPending ? (
            <SkeletonRows count={5} />
          ) : inbox.isError ? (
            <EmptyState icon="cloud-off" title="Couldn't load your inbox" hint="Check your connection, then pull down to try again." />
          ) : (
            <EmptyState icon="check-check" title="Inbox zero" hint="Capture anything with the + below, online or not. Sort it into a task, project or resource later." />
          )
        }
        renderItem={({ item: row, index }) => (
          <Animated.View exiting={FadeOut.duration(motion.fast)}>
            <PanelRow place={placeOf(index, rows.length)}>
              <Pressable accessibilityRole="button" accessibilityHint="Sort it" onPress={() => onRowPress(row)} style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}>
                <Icon name={TYPE_ICON[row.type]} size={19} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[type.body, { color: colors.foreground, fontWeight: "500" }]} numberOfLines={3}>
                    {row.title}
                  </Text>
                  <DetailsLine details={row.details} areas={capture.areas} projects={capture.projects} />
                  {row.sync === "synced" ? null : (
                    <View style={s.meta}>
                      <Icon name={row.sync === "failed" ? "circle-alert" : "cloud-upload"} size={13} color={row.sync === "failed" ? colors.error : colors.muted} />
                      <Text style={[type.meta, { flex: 1, color: row.sync === "failed" ? colors.error : colors.muted }]} numberOfLines={2}>
                        {row.sync === "failed" ? `${row.error ?? "Couldn't sync"}. Tap for options` : "Waiting to sync"}
                      </Text>
                    </View>
                  )}
                </View>
                <Icon name="chevron-right" size={16} />
              </Pressable>
            </PanelRow>
          </Animated.View>
        )}
      />
      <ProcessSheet row={processing} onClose={() => setProcessing(null)} />
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  meta: { flexDirection: "row", alignItems: "center", gap: 4 },
});
