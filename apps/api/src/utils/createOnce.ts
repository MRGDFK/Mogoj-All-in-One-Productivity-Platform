import { isUniqueViolation } from "../modules/inbox/idempotency.js";

/**
 * Create-at-most-once for a client-generated id (offline mobile retries). A clientId seen before
 * returns the existing record; losing a concurrent race (unique violation on userId+clientId)
 * returns the winner. Without a clientId it is a plain create. `created` tells the caller whether
 * to write side effects such as the activity log.
 */
export async function createOnce<T>(
  clientId: string | undefined,
  find: () => Promise<T | null>,
  create: () => Promise<T>,
): Promise<{ record: T; created: boolean }> {
  if (clientId) {
    const existing = await find();
    if (existing) return { record: existing, created: false };
  }
  try {
    return { record: await create(), created: true };
  } catch (err) {
    if (clientId && isUniqueViolation(err)) {
      const winner = await find();
      if (winner) return { record: winner, created: false };
    }
    throw err;
  }
}
