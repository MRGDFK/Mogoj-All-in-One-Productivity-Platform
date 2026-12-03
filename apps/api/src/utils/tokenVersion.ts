import type { AccessTokenPayload } from "./generateToken.js";

/** An access token is only good while the user exists and its version matches theirs. */
export function isTokenVersionCurrent(
  payload: AccessTokenPayload,
  user: { tokenVersion: number } | null,
): boolean {
  // Tokens signed before versioning carry no `tv`; they match the column's default of 0.
  return user !== null && (payload.tv ?? 0) === user.tokenVersion;
}
