/** Two clients sharing one token (the mobile app and its widget) can race a refresh; a loser within this window is not theft. */
export const ROTATION_GRACE_MS = 60_000;

/** "race": rotated moments ago by another client (tab, widget) — not theft, and nothing to rotate. */
export type RefreshDecision = "rotate" | "race" | "reject" | "revokeAll";

export function decideRefresh(
  token: { revokedAt: Date | null; expiresAt: Date } | null,
  now: Date,
): RefreshDecision {
  if (!token) return "reject";
  if (token.revokedAt) {
    return now.getTime() - token.revokedAt.getTime() <= ROTATION_GRACE_MS ? "race" : "revokeAll";
  }
  return token.expiresAt < now ? "reject" : "rotate";
}
