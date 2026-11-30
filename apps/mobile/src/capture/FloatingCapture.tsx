import { useEffect, useState } from "react";
import { BackHandler, Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider, useSession } from "../lib/session";
import { OutboxProvider, useOutbox } from "../lib/outboxContext";
import { QuickCaptureDialog } from "../components/QuickCapture";
import { motion } from "../lib/theme";

const queryClient = new QueryClient();
const SYNC_WAIT_MS = 2500;

/**
 * Root of CaptureActivity: a see-through Android screen that floats Quick Capture over whatever
 * app is open (opened by the app shortcut, the widgets and gesture apps). Closing it returns there.
 */
export function FloatingCapture() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <OutboxProvider>
            <Floating />
          </OutboxProvider>
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function Floating() {
  const { status } = useSession();
  const outbox = useOutbox();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (status !== "signedOut") return;
    void Linking.openURL("mogoj://login");
    BackHandler.exitApp();
  }, [status]);

  async function close() {
    setVisible(false);
    // Give a fresh capture a moment to sync; anything left stays queued for the app's next sync
    await Promise.race([outbox.flush(), new Promise((r) => setTimeout(r, SYNC_WAIT_MS))]);
    setTimeout(() => BackHandler.exitApp(), motion.base);
  }

  if (status !== "signedIn") return null;
  return (
    <QuickCaptureDialog
      visible={visible}
      onClose={() => void close()}
      onOpenInbox={() => {
        void Linking.openURL("mogoj://inbox");
        BackHandler.exitApp();
      }}
    />
  );
}
