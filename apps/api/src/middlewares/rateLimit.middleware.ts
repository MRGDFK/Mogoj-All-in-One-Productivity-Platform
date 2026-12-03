import type { Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";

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

export const globalLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 600, message });
export const authLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 10, message, keyGenerator: authKey });
