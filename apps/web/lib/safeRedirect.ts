// Any fixed origin works: it only tells us whether `from` stays on the site it is resolved against.
const BASE = "http://mogoj.invalid";

/** Where to go after signing in: the `?from=` path if it stays on this site, else HQ. */
export function safeRedirectPath(from: string | null | undefined): string {
  if (!from || !from.startsWith("/")) return "/";
  // Resolve the way the browser will: it strips tab/CR/LF and reads "//host" and "/\host" as
  // other sites, so prefix checks on the raw string are not enough.
  let url: URL;
  try {
    url = new URL(from, BASE);
  } catch {
    return "/";
  }
  return url.origin === BASE ? url.pathname + url.search + url.hash : "/";
}
