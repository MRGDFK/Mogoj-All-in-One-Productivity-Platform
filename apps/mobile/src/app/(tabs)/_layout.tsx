import { useEffect } from "react";
import { Redirect, Tabs } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { inboxReminders, readNotificationPrefs } from "@mogoj/shared";
import { useSession } from "../../lib/session";
import { withOfflineCache } from "../../lib/cache";
import { syncReminders } from "../../lib/notifications";
import { unsyncedReminders } from "../../lib/outbox";
import { useInboxRows, useOutbox } from "../../lib/outboxContext";
import type { ListedTask } from "../../components/TaskItem";
import { colors } from "../../lib/theme";
import { TabBar } from "../../components/TabBar";

/** Re-plan the phone's reminders whenever the tasks, the inbox or the reminder settings change. */
function useReminderSync() {
  const { api, status, user } = useSession();
  const tasks = useQuery({
    queryKey: ["tasks"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.tasks", () => api.request<ListedTask[]>("GET", "/tasks")),
  });
  const inbox = useInboxRows().query.data;
  const { queue } = useOutbox();
  const unsyncedKey = JSON.stringify(unsyncedReminders(inbox ?? [], queue));
  const prefsKey = JSON.stringify(readNotificationPrefs(user?.preferences));
  useEffect(() => {
    // Signed out: clear the schedule so the next person on this phone doesn't get these reminders.
    if (status === "signedOut") void syncReminders([], readNotificationPrefs({}));
  }, [status]);
  useEffect(() => {
    // Before /auth/me answers (e.g. offline launch) we don't know the settings: leave the schedule alone.
    if (!user || !tasks.data) return;
    void syncReminders([...tasks.data, ...inboxReminders([...(inbox ?? []), ...JSON.parse(unsyncedKey)])], JSON.parse(prefsKey));
  }, [tasks.data, inbox, unsyncedKey, prefsKey, user]);
}

export default function TabsLayout() {
  const { status } = useSession();
  useReminderSync();
  if (status === "signedOut") return <Redirect href="/login" />;

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background }, animation: "fade" }}
    >
      <Tabs.Screen name="home" options={{ title: "Home" }} />
      <Tabs.Screen name="inbox" options={{ title: "Inbox" }} />
      <Tabs.Screen name="tasks" options={{ title: "Tasks" }} />
      <Tabs.Screen name="projects" options={{ title: "Projects" }} />
    </Tabs>
  );
}
