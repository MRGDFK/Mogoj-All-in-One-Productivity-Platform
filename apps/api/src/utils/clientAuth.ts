// Pure helpers for telling mobile (Bearer) clients apart from the web
// (cookie) client. No env/Prisma imports so they stay unit-testable.

export type AuthVia = "bearer" | "cookie";

/** Token from `Authorization: Bearer <token>`, or null if absent/malformed/other scheme. */
export function parseBearerToken(header: string | undefined): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(header?.trim() ?? "");
  return match?.[1] ?? null;
}

/** True when the request carries `X-Client-Type: mobile`. */
export function isMobileClient(header: string | undefined): boolean {
  return header?.trim().toLowerCase() === "mobile";
}

// Browsers never attach an Authorization header on their own, so a
// Bearer-authenticated request can't be forged cross-site; cookie (or
// unauthenticated) requests keep the double-submit check.
export function shouldSkipCsrf(authVia: AuthVia | undefined): boolean {
  return authVia === "bearer";
}
