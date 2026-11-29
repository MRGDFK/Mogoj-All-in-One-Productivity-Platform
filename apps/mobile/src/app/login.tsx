import { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSession } from "../lib/session";
import { ApiRequestError } from "../lib/apiClient";
import { colors, radius, space, surfaces } from "../lib/theme";
import { Button, Card, styles } from "../components/ui";
import { MogojMark } from "../components/MogojMark";

const loginStyles = StyleSheet.create({
  mark: {
    width: 56,
    height: 56,
    borderRadius: 18,
    marginBottom: space.lg,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#151820",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.09), 0 12px 32px rgba(0,0,0,0.5), 0 0 40px -10px rgba(124,156,255,0.6)",
  },
});

export default function Login() {
  const { status, signIn } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === "signedIn") return <Redirect href="/inbox" />;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient colors={[colors.backgroundTop, colors.background]} locations={[0, 0.6]} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, justifyContent: "center", padding: space.lg }}
      >
        <View style={loginStyles.mark}>
          <MogojMark size={36} />
        </View>
        <Text style={[styles.title, { marginBottom: space.xs }]}>Mogoj</Text>
        <Text style={[styles.muted, { marginBottom: space.xl }]}>Capture now, sort it out later.</Text>
        <Card style={[surfaces.overlay, { gap: space.md, borderRadius: radius.lg }]}>
          <View style={{ gap: space.xs }}>
            <Text style={styles.muted}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Email"
            />
          </View>
          <View style={{ gap: space.xs }}>
            <Text style={styles.muted}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              onSubmitEditing={submit}
              accessibilityLabel="Password"
            />
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label={busy ? "Signing in…" : "Sign in"} onPress={submit} disabled={busy || !email || !password} />
        </Card>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
