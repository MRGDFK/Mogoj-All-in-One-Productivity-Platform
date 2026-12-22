import type { QueryClient } from "@tanstack/react-query";
import { ApiRequestError } from "./apiClient";

/** Which query each saved list (withOfflineCache) belongs to. */
const SAVED_QUERIES = {
  "mogoj.dashboard": ["dashboard"],
  "mogoj.tasks": ["tasks"],
  "mogoj.projects": ["projects"],
  "mogoj.areas": ["areas", "active"],
  "mogoj.inboxCache": ["inbox", "captured"],
  "mogoj.resources": ["resources"],
  "mogoj.archive": ["archive"],
} as const;

/** Shows the last saved lists at once. They are marked stale, so every screen still refetches. */
export function hydrateQueries(queryClient: QueryClient, read: (key: keyof typeof SAVED_QUERIES) => string | null): void {
  for (const [key, queryKey] of Object.entries(SAVED_QUERIES) as [keyof typeof SAVED_QUERIES, readonly string[]][]) {
    if (queryClient.getQueryData(queryKey) !== undefined) continue;
    try {
      const saved = read(key);
      if (saved) queryClient.setQueryData(queryKey, JSON.parse(saved), { updatedAt: 0 });
    } catch {
      // Unreadable copy: the screen loads from the server as usual
    }
  }
}

/** App start: open from what's on the phone, then confirm with the server. Only a rejected session signs out. */
export async function restoreSession<U>(o: {
  hasTokens: () => Promise<boolean>;
  loadCached: () => U | null;
  fetchUser: () => Promise<U>;
  apply: (status: "signedIn" | "signedOut", user: U | null) => void;
}): Promise<void> {
  // A token store that can't be read is a sign-in, not an endless spinner
  if (!(await o.hasTokens().catch(() => false))) return o.apply("signedOut", null);
  o.apply("signedIn", o.loadCached());
  try {
    const user = await o.fetchUser();
    // Signed out while this was in flight: don't sign back in
    if (await o.hasTokens()) o.apply("signedIn", user);
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 401) o.apply("signedOut", null);
  }
}
