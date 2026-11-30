import { Alert, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "../../lib/session";
import { useOutbox } from "../../lib/outboxContext";
import { attentionItems, type AttentionItem } from "../../lib/outbox";
import { API_URL } from "../../lib/config";
import { colors, motion, space } from "../../lib/theme";
import { Button, Card, PressableCard, Screen, styles, useBottomInset } from "../../components/ui";
import { OfflineMarker } from "../../components/TabBar";

export default function More() {
  const { user, signOut } = useSession();
  const outbox = useOutbox();
  const queryClient = useQueryClient();
  const router = useRouter();
  const bottom = useBottomInset();
  const unsynced = outbox.queue.length;
  const attention = attentionItems(outbox.queue);
  const waiting = unsynced - attention.length;

  async function doSignOut() {
    await outbox.clear();
    queryClient.clear();
    await signOut();
  }

  function confirmSignOut() {
    if (!unsynced) return void doSignOut();
    Alert.alert(
      "Sign out?",
      `${unsynced} change${unsynced === 1 ? " hasn't" : "s haven't"} synced yet and will be lost.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Sign out", style: "destructive", onPress: () => void doSignOut() },
      ],
    );
  }

  function resolve(item: AttentionItem) {
    // Conflicts need the latest server version, which the Tasks tab has.
    if (item.conflict) return router.navigate("/tasks");
    Alert.alert(item.action, item.error, [
      { text: "Cancel", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => outbox.discard(item.id) },
      { text: "Try again", onPress: () => outbox.retry(item.id) },
    ]);
  }

  const syncText = !unsynced
    ? "Everything is synced"
    : [
        waiting ? `${waiting} change${waiting === 1 ? "" : "s"} waiting to sync` : null,
        attention.length ? `${attention.length} need${attention.length === 1 ? "s" : ""} attention` : null,
      ]
        .filter(Boolean)
        .join(" · ");
  const initial = (user?.name ?? user?.email ?? "?").trim().charAt(0).toUpperCase();

  return (
    <Screen title="More" right={<OfflineMarker />}>
      <ScrollView style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ gap: space.lg, paddingHorizontal: space.lg, paddingBottom: bottom }}>
        <Animated.View entering={FadeInDown.duration(motion.slow).easing(motion.ease)}>
          <Card style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.brandSoft,
                borderWidth: 1,
                borderColor: "rgba(124,156,255,0.4)",
                boxShadow: "0 0 24px -6px rgba(124,156,255,0.6)",
              }}
            >
              <Text style={{ color: colors.foreground, fontSize: 20, fontWeight: "700" }}>{initial}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.text, { fontWeight: "600" }]}>{user?.name ?? "Signed in"}</Text>
              {user?.email ? <Text style={styles.muted}>{user.email}</Text> : null}
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(motion.slow).easing(motion.ease).delay(20)}>
          <PressableCard
            accessibilityRole="button"
            onPress={() => router.navigate("/projects")}
            style={{ flexDirection: "row", alignItems: "center", gap: space.md }}
          >
            <Ionicons name="folder-open-outline" size={20} color={colors.foreground} />
            <Text style={[styles.text, { flex: 1, fontWeight: "600" }]}>Projects</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </PressableCard>
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(motion.slow).easing(motion.ease).delay(40)}>
          <Card style={{ gap: space.xs }}>
            <Text style={styles.section}>Sync</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <Ionicons
                name={!outbox.online ? "cloud-offline-outline" : unsynced ? "cloud-upload-outline" : "cloud-done-outline"}
                size={18}
                color={attention.length ? colors.destructive : unsynced ? colors.muted : colors.prio.low}
              />
              <Text style={[styles.text, { flex: 1 }]}>{outbox.online ? syncText : `Offline · ${syncText}`}</Text>
            </View>
          </Card>
        </Animated.View>

        {attention.length ? (
          <View style={{ gap: space.sm }}>
            <Text style={styles.section}>Needs attention</Text>
            {attention.map((item) => (
              <PressableCard key={item.id} onPress={() => resolve(item)} style={{ gap: space.xs }}>
                <Text style={styles.text} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={styles.muted}>{item.action}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
                  <Ionicons name="alert-circle-outline" size={14} color={colors.destructive} />
                  <Text style={[styles.error, { flex: 1 }]} numberOfLines={2}>
                    {item.conflict ? "Changed on another device. Tap to choose in Tasks" : item.error}
                  </Text>
                </View>
              </PressableCard>
            ))}
          </View>
        ) : null}

        <Animated.View entering={FadeInDown.duration(motion.slow).easing(motion.ease).delay(80)}>
          <Card style={{ gap: space.xs }}>
            <Text style={styles.section}>Server</Text>
            <Text style={styles.muted} selectable>
              {API_URL}
            </Text>
          </Card>
        </Animated.View>

        <Button label="Sign out" tone="danger" onPress={confirmSignOut} />
      </ScrollView>
    </Screen>
  );
}
