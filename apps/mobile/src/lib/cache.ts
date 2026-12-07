import Storage from "expo-sqlite/kv-store";
import { ApiRequestError } from "./apiClient";

export const CACHE_KEYS = ["mogoj.inboxCache", "mogoj.areas", "mogoj.projects", "mogoj.tasks", "mogoj.dashboard", "mogoj.resources", "mogoj.archive", "mogoj.weatherCoords"] as const;
type CacheKey = (typeof CACHE_KEYS)[number];

/** Loads from the API and remembers the result; offline, returns the last result instead. */
export async function withOfflineCache<T>(key: CacheKey, load: () => Promise<T>): Promise<T> {
  try {
    const fresh = await load();
    await Storage.setItem(key, JSON.stringify(fresh));
    return fresh;
  } catch (err) {
    const cached = await Storage.getItem(key);
    if (err instanceof ApiRequestError && err.status === 0 && cached) return JSON.parse(cached) as T;
    throw err;
  }
}

export async function clearOfflineCache(): Promise<void> {
  await Promise.all(CACHE_KEYS.map((k) => Storage.removeItem(k)));
}
