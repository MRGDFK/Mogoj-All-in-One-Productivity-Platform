import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { Text, TextInput } from "../components/Text";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "../lib/session";
import { useOutbox } from "../lib/outboxContext";
import { ApiRequestError } from "../lib/apiClient";
import { colors, space } from "../lib/theme";
import { Button, Card, Screen, styles } from "../components/ui";

export default function DeleteAccount() {
  const { user, api, signOut } = useSession();
  const outbox = useOutbox();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = email.trim().toLowerCase() === user?.email.toLowerCase();

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await api.request("DELETE", "/auth/account", { email: email.trim() });
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong");
      setBusy(false);
      return;
    }
    await outbox.clear();
    queryClient.clear();
    await signOut();
  }

  return (
    <Screen title="Delete account" onBack>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled">
          <Card style={{ gap: space.md }}>
            <Text style={styles.text}>
              This permanently deletes your account and everything in it: tasks, projects, areas, resources, journal and uploaded
              files. It can&apos;t be undone.
            </Text>
            <View style={{ gap: space.xs }}>
              <Text style={styles.muted}>Type {user?.email} to confirm</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                placeholderTextColor={colors.muted}
                accessibilityLabel="Your account email"
              />
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button label={busy ? "Deleting…" : "Delete my account"} tone="danger" onPress={() => void remove()} disabled={busy || !matches} />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
