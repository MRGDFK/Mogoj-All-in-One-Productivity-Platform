import { useEffect } from "react";
import { Stack, router, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "../lib/session";
import { OutboxProvider } from "../lib/outboxContext";
import { colors } from "../lib/theme";
import { QuickCaptureProvider } from "../components/QuickCapture";
import { SidePanelProvider } from "../components/SidePanel";
import { setupNotifications } from "../lib/notifications";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

export default function RootLayout() {
  // Tapping a reminder opens its screen (Tasks for a due-day reminder, HQ for the summary).
  useEffect(() => setupNotifications((url) => router.push(url as Href)), []);
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <OutboxProvider>
          <QuickCaptureProvider>
            <SidePanelProvider>
              <StatusBar style="light" />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.background },
                  animation: "fade",
                }}
              >
                <Stack.Screen name="capture" options={{ animation: "slide_from_bottom", gestureEnabled: true }} />
              </Stack>
            </SidePanelProvider>
          </QuickCaptureProvider>
        </OutboxProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
