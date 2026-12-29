import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

// Links we email. Nothing is stored: each token is signed with a key derived from the user's current
// state, so using a reset link (which changes the password) also invalidates it.
type Purpose = "reset" | "verify";
interface TokenUser {
  id: string;
  email: string;
  passwordHash: string | null;
  tokenVersion: number;
}

const LIFETIME = { reset: "30m", verify: "7d" } as const;

function key(purpose: Purpose, user: TokenUser): string {
  const state = purpose === "reset" ? [user.passwordHash, user.tokenVersion] : [user.email];
  return crypto.createHmac("sha256", env.JWT_REFRESH_SECRET).update(JSON.stringify([purpose, user.id, ...state])).digest("hex");
}

export function createEmailToken(purpose: Purpose, user: TokenUser): string {
  return jwt.sign({ sub: user.id }, key(purpose, user), { expiresIn: LIFETIME[purpose] });
}

/** Who the token claims to be for. Unverified: load that user, then check emailTokenMatches. */
export function emailTokenUserId(token: string): string | null {
  const sub = jwt.decode(token)?.sub;
  return typeof sub === "string" ? sub : null;
}

export function emailTokenMatches(purpose: Purpose, token: string, user: TokenUser): boolean {
  try {
    return (jwt.verify(token, key(purpose, user), { algorithms: ["HS256"] }) as jwt.JwtPayload).sub === user.id;
  } catch {
    return false;
  }
}
