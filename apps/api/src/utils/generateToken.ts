import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { env } from "../config/env.js";

export interface AccessTokenPayload {
  sub: string; // userId
  tv?: number; // user's tokenVersion when issued; absent on tokens from before versioning
}

export function signAccessToken(userId: string, tokenVersion = 0): string {
  const options: jwt.SignOptions = {
    expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions["expiresIn"],
  };
  return jwt.sign({ sub: userId, tv: tokenVersion } satisfies AccessTokenPayload, env.JWT_ACCESS_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
}

// Refresh tokens are opaque random strings, not JWTs — the JWT signature
// alone can't be revoked, so we store a hash of this value in RefreshToken
// and check it there on every /auth/refresh call.
export function generateOpaqueToken(): string {
  return crypto.randomBytes(48).toString("hex");
}

/**
 * The token a refresh token rotates into. Deriving it (rather than drawing a random one) lets a client
 * whose refresh response was lost get the same replacement again, though we only store hashes.
 */
export function successorToken(token: string): string {
  return crypto.createHmac("sha256", env.JWT_REFRESH_SECRET).update(token).digest("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
