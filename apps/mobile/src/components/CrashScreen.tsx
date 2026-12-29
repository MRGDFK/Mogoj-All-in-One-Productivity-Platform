import { useEffect } from "react";
import { Linking, View } from "react-native";
import { Text } from "./Text";
import type { ErrorBoundaryProps } from "expo-router";
import { problemEmailUrl, reportCrash } from "../lib/errorReporting";
import { space } from "../lib/theme";
import { Button, Screen, styles } from "./ui";

/** Shown in place of the app when a screen crashes. Reports the crash and offers another try. */
export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => reportCrash(error), [error]);
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: "center", gap: space.md }} accessibilityRole="alert">
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.muted}>Your saved work is safe. Try again, or tell us if it keeps happening.</Text>
        <Button label="Try again" onPress={() => void retry()} />
        <Button label="Report a problem" tone="plain" onPress={() => void Linking.openURL(problemEmailUrl()).catch(() => {})} />
      </View>
    </Screen>
  );
}
