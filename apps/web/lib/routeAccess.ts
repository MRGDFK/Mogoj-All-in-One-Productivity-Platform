const AUTH_ROUTES = ["/login", "/register"];
// Readable by anyone, signed in or not: Google's OAuth review links to these.
const PUBLIC_ROUTES = ["/privacy", "/terms", "/welcome", "/download"];
// Opened from an email, maybe on a device with no session or somebody else's.
const EMAIL_LINK_ROUTES = ["/forgot-password", "/reset-password", "/verify-email"];

export type RouteAccess = "allow" | "login" | "home" | "landing";

// The access cookie lasts 15 minutes and page requests never carry the refresh cookie (path
// /api/v1/auth), so the CSRF cookie (path /, lives as long as the refresh token) is the hint
// that a silent refresh can still succeed.
const SESSION_COOKIES = ["mogoj_access_token", "mogoj_csrf_token", "mogoj_refresh_token"];

export function hasSessionCookie(has: (name: string) => boolean): boolean {
  return SESSION_COOKIES.some(has);
}

export const isAuthRoute = (pathname: string) => AUTH_ROUTES.some((route) => pathname.startsWith(route));

/** Whether a page should ask the server who is signed in. */
export const checksSession = (pathname: string) => !isAuthRoute(pathname) && !EMAIL_LINK_ROUTES.includes(pathname);

/** What middleware does with a request, from the path and whether a session cookie exists. */
export function routeAccess(pathname: string, hasSession: boolean): RouteAccess {
  if (pathname === "/" && !hasSession) return "landing";
  // Files (robots.txt, sitemap.xml, icon.png): app routes never have an extension.
  if (/\.[a-z0-9]+$/i.test(pathname.slice(pathname.lastIndexOf("/")))) return "allow";
  if ([...PUBLIC_ROUTES, ...EMAIL_LINK_ROUTES].some((route) => pathname === route || pathname.startsWith(`${route}/`))) return "allow";
  const onAuthRoute = isAuthRoute(pathname);
  if (!hasSession && !onAuthRoute) return "login";
  if (hasSession && onAuthRoute) return "home";
  return "allow";
}
