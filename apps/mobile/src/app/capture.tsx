import { useEffect } from "react";
import { View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { useSession } from "../lib/session";
import { colors } from "../lib/theme";
import { useQuickCapture } from "../components/QuickCapture";

/**
 * mogoj://capture: opens Quick Capture over Home. The target for the app shortcut, widgets and
 * gesture apps. The dialog lives in the root provider, so it stays open after Home replaces this route.
 */
export default function Capture() {
  const { status } = useSession();
  const capture = useQuickCapture();
  const router = useRouter();

  useEffect(() => {
    if (status !== "signedIn") return;
    capture.open();
    router.replace("/home");
  }, [status, capture, router]);

  if (status === "signedOut") return <Redirect href="/login" />;
  return <View style={{ flex: 1, backgroundColor: colors.background }} />;
}
