import { Alert, Image, Linking, ScrollView, StyleSheet, View } from "react-native";
import Constants from "expo-constants";
import { Text } from "../components/Text";
import { useRouter, type Href } from "expo-router";
import { Icon } from "../components/Icon";
import { useQueryClient } from "@tanstack/react-query";
import { CONTACT_EMAIL } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { useOutbox } from "../lib/outboxContext";
import { attentionItems, type AttentionItem } from "../lib/outbox";
import { problemEmailUrl } from "../lib/errorReporting";
import { ApiRequestError } from "../lib/apiClient";
import { colors, space, type } from "../lib/theme";
import { OptionRow, PanelRow, placeOf, SectionHeader } from "../components/list";
import { Screen, styles } from "../components/ui";
import { OfflineMarker } from "../components/TabBar";
import { NotificationSettings } from "../components/NotificationSettings";

export default function Settings() {
  const { user, api, signOut } = useSession();
  const outbox = useOutbox();
  const queryClient = useQueryClient();
  const router = useRouter();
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

  async function resendConfirmation() {
    try {
      await api.request("POST", "/auth/resend-verification");
      Alert.alert("Email sent", `Open the link we sent to ${user?.email}.`);
    } catch (err) {
      Alert.alert("Couldn't send the email", err instanceof ApiRequestError ? err.message : "Try again later.");
    }
  }

  function reportProblem() {
    // Fails when the phone has no email app: show the address instead.
    Linking.openURL(problemEmailUrl(user?.id)).catch(() => Alert.alert("No email app found", `Write to us at ${CONTACT_EMAIL}.`));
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
    <Screen title="Settings" onBack right={<OfflineMarker />}>
      <ScrollView style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl }}>
        <View style={s.who}>
          <View style={s.avatar}>
            {user?.avatar ? (
              <Image source={{ uri: user.avatar }} style={{ width: 48, height: 48, borderRadius: 24 }} accessibilityIgnoresInvertColors />
            ) : (
              <Text style={[type.heading, { color: colors.foreground }]}>{initial}</Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[type.heading, { color: colors.foreground }]}>{user?.name ?? "Signed in"}</Text>
            {user?.email ? <Text style={styles.muted}>{user.email}</Text> : null}
          </View>
        </View>

        {/* undefined on a profile saved before this existed: only null means "not confirmed" */}
        {user?.emailVerifiedAt === null ? (
          <OptionRow icon="mail" label="Confirm your email" hint="Needed to reset a forgotten password. Tap to send the link again." chevron={false} place={placeOf(0, 1)} onPress={() => void resendConfirmation()} />
        ) : null}

        <SectionHeader title="Sync" />
        <PanelRow place={placeOf(0, 1)}>
          <View style={s.sync}>
            <Icon
              name={!outbox.online ? "cloud-off" : unsynced ? "cloud-upload" : "cloud-check"}
              size={19}
              color={attention.length ? colors.error : unsynced ? colors.muted : colors.prio.low}
            />
            <Text style={[type.label, { color: colors.foreground, flex: 1 }]}>{outbox.online ? syncText : `Offline · ${syncText}`}</Text>
          </View>
        </PanelRow>

        {attention.length ? (
          <>
            <SectionHeader title="Needs attention" count={attention.length} tone="overdue" />
            {attention.map((item, i) => (
              <OptionRow
                key={item.id}
                icon="circle-alert"
                label={item.title}
                hint={`${item.action}. ${item.conflict ? "Changed on another device, tap to choose" : item.error}`}
                chevron={false}
                place={placeOf(i, attention.length)}
                onPress={() => resolve(item)}
              />
            ))}
          </>
        ) : null}

        <NotificationSettings />

        <SectionHeader title="Account" />
        <OptionRow icon="message-circle-warning" label="Report a problem" place={placeOf(0, 3)} onPress={reportProblem} />
        <OptionRow icon="log-out" label="Sign out" chevron={false} place={placeOf(1, 3)} onPress={confirmSignOut} />
        <OptionRow icon="trash-2" label="Delete account" tone="danger" place={placeOf(2, 3)} onPress={() => router.push("/delete-account" as Href)} />
        <Text style={s.version}>Mogoj {Constants.expoConfig?.version ?? ""}</Text>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  who: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm, marginBottom: space.md },
  avatar: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: colors.brandSoft, borderWidth: 1, borderColor: "rgba(124,156,255,0.4)" },
  sync: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg },
  version: { ...type.meta, color: colors.muted, textAlign: "center", marginTop: space.xl },
});
