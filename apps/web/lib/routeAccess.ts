const AUTH_ROUTES = ["/login", "/register"];
// Readable by anyone, signed in or not: Google's OAuth review links to these.
const PUBLIC_ROUTES = ["/privacy", "/terms"];

export type RouteAccess = "allow" | "login" | "home";

/** What middleware does with a request, from the path and whether a session cookie exists. */
export function routeAccess(pathname: string, hasSession: boolean): RouteAccess {
  if (PUBLIC_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))) return "allow";
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));
  if (!hasSession && !isAuthRoute) return "login";
  if (hasSession && isAuthRoute) return "home";
  return "allow";
}
