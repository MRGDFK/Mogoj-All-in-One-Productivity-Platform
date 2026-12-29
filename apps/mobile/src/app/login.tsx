import { useRef, useState, type ComponentRef } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from "react-native";
import { useSharedValue, withSpring } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { formCompleteness, loginSchema } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { ApiRequestError } from "../lib/apiClient";
import { WEB_URL } from "../lib/config";
import { colors, radius, space, surfaces } from "../lib/theme";
import { AuthBackdrop } from "../components/AuthBackdrop";
import { Button, Card, styles } from "../components/ui";
import { MogojMark } from "../components/MogojMark";
import { GoogleMark } from "../components/GoogleMark";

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

function WebLink({ label, path }: { label: string; path: string }) {
  return (
    <Pressable accessibilityRole="link" hitSlop={12} onPress={() => void Linking.openURL(`${WEB_URL}${path}`)}>
      <Text style={{ color: colors.brand, fontSize: 14, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

export default function Login() {
  const { status, signIn, signInWithGoogle } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const { width, height } = useWindowDimensions();
  const touch = useSharedValue({ x: 0, y: 0 });
  const lookAt = (x: number, y: number) => (touch.value = withSpring({ x, y }, { stiffness: 60, damping: 18, mass: 1 }));
  // Touch events only watch: scrolling, typing and the buttons keep working as they did.
  const onTouch = (e: GestureResponderEvent) => {
    lookAt((e.nativeEvent.pageX / width) * 2 - 1, (e.nativeEvent.pageY / height) * 2 - 1);
  };
  const onLift = () => lookAt(0, 0);

  if (status === "signedIn") return <Redirect href="/home" />;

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

  async function google() {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Google sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.background }}
      onTouchStart={onTouch}
      onTouchMove={onTouch}
      onTouchEnd={onLift}
      onTouchCancel={onLift}
    >
      <LinearGradient colors={[colors.backgroundTop, colors.background]} locations={[0, 0.6]} style={StyleSheet.absoluteFill} />
      <AuthBackdrop touch={touch} progress={formCompleteness(loginSchema, { email: email.trim(), password })} />
      {/* Edge-to-edge Android no longer resizes for the keyboard, so pad on both platforms. */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: space.lg }}
          keyboardShouldPersistTaps="handled"
        >
        <View style={{ alignItems: "center" }}>
          <View style={loginStyles.mark}>
            <MogojMark size={36} />
          </View>
          <Text style={[styles.title, { marginBottom: space.xs, textAlign: "center" }]}>Mogoj</Text>
          <Text style={[styles.muted, { marginBottom: space.xl, textAlign: "center" }]}>Capture now, sort it out later.</Text>
        </View>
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
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
              placeholderTextColor={colors.muted}
              accessibilityLabel="Email"
            />
          </View>
          <View style={{ gap: space.xs }}>
            <Text style={styles.muted}>Password</Text>
            <TextInput
              ref={passwordRef}
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
              accessibilityLabel="Password"
            />
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label={busy ? "Signing in…" : "Sign in"} onPress={submit} disabled={busy || !email || !password} magnetic />
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <View style={{ flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.1)" }} />
            <Text style={styles.muted}>or</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.1)" }} />
          </View>
          <Button label="Continue with Google" tone="plain" icon={<GoogleMark />} onPress={google} disabled={busy} magnetic />
        </Card>
        <View style={{ flexDirection: "row", justifyContent: "center", gap: space.xl, marginTop: space.lg }}>
          <WebLink label="Create account" path="/register" />
          <WebLink label="Forgot password?" path="/forgot-password" />
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
