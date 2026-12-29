import type { Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { parseBearerToken } from "../utils/clientAuth.js";
import { ACCESS_TOKEN_COOKIE } from "../utils/cookieOptions.js";
import { verifyAccessToken } from "../utils/generateToken.js";

// The default in-memory store is per instance; on serverless each instance
// counts separately, so these limits are best-effort, not a hard guarantee.
const base = { standardHeaders: true, legacyHeaders: false } as const;
const message = { success: false, message: "Too many requests, please try again later", data: null };

// Key credential attempts by address *and* account: behind the web rewrite many users can share
// one address, and an address-only key would let one client lock all of them out.
function authKey(req: Request): string {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  return `${ipKeyGenerator(req.ip ?? "")}|${email}`;
}

// Signed-in requests count per user, for the same reason. The signature is checked (no database), so
// invented tokens can't mint new allowances; everything else counts against the address.
function globalKey(req: Request): string {
  const token = parseBearerToken(req.header("authorization")) ?? (req.cookies?.[ACCESS_TOKEN_COOKIE] as string | undefined);
  try {
    if (token) return `user:${verifyAccessToken(token).sub}`;
  } catch {
    // expired or invalid: fall through to the address
  }
  return ipKeyGenerator(req.ip ?? "");
}

export const globalLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 600, message, keyGenerator: globalKey });
export const authLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 10, message, keyGenerator: authKey });
// Each request sends someone an email: per typed address when signed out, per user when signed in.
export const emailLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 3,
  message,
  keyGenerator: (req) => (req.body?.email ? authKey(req) : globalKey(req)),
});
