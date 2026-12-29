/** Asks for browser notification permission, once. Call it from a click or key press that sets a reminder. */
export function askToNotify() {
  if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
}

const SHOWN_KEY = "mogoj.shownReminders";

/** Marks a reminder as shown, so other open tabs and reloads don't repeat it. False when it already was. */
export function claimReminder(id: string): boolean {
  try {
    const shown: string[] = JSON.parse(localStorage.getItem(SHOWN_KEY) ?? "[]");
    if (shown.includes(id)) return false;
    localStorage.setItem(SHOWN_KEY, JSON.stringify([...shown, id].slice(-200)));
  } catch {
    // storage blocked: show it anyway
  }
  return true;
}
