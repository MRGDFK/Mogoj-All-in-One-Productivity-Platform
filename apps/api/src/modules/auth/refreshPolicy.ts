interface TokenState {
  revokedAt: Date | null;
  expiresAt: Date;
}

/** "replay": already rotated, but the client never used the replacement (lost response, or two clients racing): hand it out again. */
export type RefreshDecision = "rotate" | "replay" | "reject" | "revokeAll";

/** `successor` is the token this one rotates into; `successorUsed` means that one was rotated in turn. */
export function decideRefresh(
  { token, successor, successorUsed }: { token: TokenState | null; successor: TokenState | null; successorUsed: boolean },
  now: Date,
): RefreshDecision {
  if (!token) return "reject";
  if (!token.revokedAt) return token.expiresAt < now ? "reject" : "rotate";
  // Someone already moved past the replacement, so whoever still holds the old token may have stolen it.
  if (successorUsed) return "revokeAll";
  return successor && !successor.revokedAt && successor.expiresAt >= now ? "replay" : "reject";
}
