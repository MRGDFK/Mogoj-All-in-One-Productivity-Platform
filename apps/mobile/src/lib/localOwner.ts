/** kv key holding the id of the account that owns the outbox queue and offline caches. */
export const LOCAL_OWNER_KEY = "mogoj.localOwner";

export type LocalDataAction = "keep" | "adopt" | "reset";

/**
 * What to do with on-device data when `userId` signs in. A different account must neither send the
 * previous account's queued writes nor see its cached lists; the same account keeps its unsynced work.
 */
export function localDataAction(storedOwnerId: string | null, userId: string): LocalDataAction {
  if (storedOwnerId === null) return "adopt"; // saved before owners were recorded: it was this device's account
  return storedOwnerId === userId ? "keep" : "reset";
}
