/** Where to go after signing in: the `?from=` path if it stays on this site, else HQ. */
export function safeRedirectPath(from: string | null | undefined): string {
  // "//host" and "/\host" are treated by browsers as other sites.
  if (!from || !from.startsWith("/") || from.startsWith("//") || from.startsWith("/\\")) return "/";
  return from;
}
