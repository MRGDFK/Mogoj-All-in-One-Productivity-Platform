import { useEffect } from "react";
import { Stack, router, type ErrorBoundaryProps, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "../lib/session";
import { OutboxProvider } from "../lib/outboxContext";
import { colors } from "../lib/theme";
import { SidePanelProvider } from "../components/SidePanel";
import { ActionsProvider } from "../components/Actions";
import { setupNotifications } from "../lib/notifications";
import { CrashScreen } from "../components/CrashScreen";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

/** Expo Router shows this when a screen crashes. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  // Without the clear, the retry would draw the same cached data and crash again.
  return <CrashScreen error={error} retry={() => (queryClient.clear(), retry())} />;
}

export default function RootLayout() {
  // Tapping a reminder opens its screen (the task itself for a due-day reminder, HQ for the rest).
  useEffect(() => setupNotifications((url) => router.push(url as Href)), []);
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <OutboxProvider>
          <SidePanelProvider>
            <StatusBar style="light" />
            <ActionsProvider>
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.background },
                  animation: "slide_from_right",
                }}
              >
                <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
                <Stack.Screen name="login" options={{ animation: "fade" }} />
                {/* Draws its own backdrop and entrance over the screen it was opened from */}
                <Stack.Screen name="capture" options={{ presentation: "transparentModal", animation: "none", contentStyle: { backgroundColor: "transparent" } }} />
              </Stack>
            </ActionsProvider>
          </SidePanelProvider>
        </OutboxProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
