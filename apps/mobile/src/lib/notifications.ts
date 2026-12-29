import { Platform } from "react-native";
import { inboxReminders, planReminders, readNotificationPrefs, type NotificationPrefs, type PlannedReminder, type ReminderTask } from "@mogoj/shared";

type Notifications = typeof import("expo-notifications");

// Loaded lazily: a build made before expo-notifications was added has no native module, and
// importing it there would throw. Without it, reminders are simply off.
let mod: Notifications | null | undefined;
function load(): Notifications | null {
  if (mod === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      mod = require("expo-notifications") as Notifications;
    } catch {
      mod = null;
    }
  }
  return mod;
}

export const notificationsAvailable = () => load() !== null;

const CHANNEL = "reminders";

/** Show reminders while the app is open too, and route a tap to its screen. Call once at startup. */
export function setupNotifications(open: (url: string) => void): () => void {
  const N = load();
  if (!N) return () => {};
  N.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  const sub = N.addNotificationResponseReceivedListener((res) => {
    const url = res.notification.request.content.data?.url;
    if (typeof url === "string") open(url);
  });
  return () => sub.remove();
}

/** Asks once (Android 13+ shows the system prompt); true when reminders may be shown. */
export async function requestNotificationPermission(): Promise<boolean> {
  const N = load();
  if (!N) return false;
  const current = await N.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await N.requestPermissionsAsync()).granted;
}

let queue: Promise<void> = Promise.resolve();

/**
 * Replace every scheduled Mogoj reminder with a fresh plan from the latest tasks.
 * Runs one at a time, so overlapping syncs can't leave duplicates.
 */
export function syncReminders(tasks: ReminderTask[], prefs: NotificationPrefs): Promise<void> {
  queue = queue.then(() => schedule(tasks, prefs)).catch(() => {});
  return queue;
}

async function schedule(tasks: ReminderTask[], prefs: NotificationPrefs) {
  const N = load();
  if (!N) return;
  await N.cancelAllScheduledNotificationsAsync();
  // The plan itself honours the switch (a task's own reminder fires even when it's off).
  await scheduleAll(N, planReminders(tasks, prefs, new Date()));
}

/**
 * Schedules a fresh capture's own reminder right away, offline and from the floating capture box too.
 * The next sync replaces it with the server item's.
 */
export async function remindOfCapture(item: { clientId: string; title: string; remindAt?: string | null }, ask: boolean) {
  const N = load();
  if (!N || !item.remindAt) return;
  const plan = planReminders(inboxReminders([{ ...item, id: item.clientId, status: "captured" }]), readNotificationPrefs({}), new Date());
  if (ask) await requestNotificationPermission().catch(() => false);
  queue = queue.then(() => scheduleAll(N, plan)).catch(() => {});
  return queue;
}

async function scheduleAll(N: Notifications, plan: PlannedReminder[]) {
  if (!(await N.getPermissionsAsync()).granted) return;
  if (Platform.OS === "android") {
    await N.setNotificationChannelAsync(CHANNEL, { name: "Reminders", importance: N.AndroidImportance.HIGH });
  }
  for (const r of plan) {
    await N.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, data: { url: r.kind === "due" ? `/tasks/${r.taskId}` : "/home" } },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
  }
}

/** A test reminder a few seconds from now, so the user sees what they look like. */
export async function sendTestNotification() {
  const N = load();
  if (!N) return;
  if (Platform.OS === "android") {
    await N.setNotificationChannelAsync(CHANNEL, { name: "Reminders", importance: N.AndroidImportance.HIGH });
  }
  await N.scheduleNotificationAsync({
    content: { title: "Mogoj reminders are on", body: "This is how a reminder looks." },
    trigger: { type: N.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: CHANNEL },
  });
}
