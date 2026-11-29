import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "../lib/session";
import { OutboxProvider } from "../lib/outboxContext";
import { colors } from "../lib/theme";
import { QuickCaptureProvider } from "../components/QuickCapture";

const queryClient = new QueryClient();

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <OutboxProvider>
          <QuickCaptureProvider>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
                animation: "fade",
              }}
            />
          </QuickCaptureProvider>
        </OutboxProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
