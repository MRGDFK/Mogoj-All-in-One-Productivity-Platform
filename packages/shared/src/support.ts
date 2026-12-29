export const CONTACT_EMAIL = "sharjilskhan3771@gmail.com";

/** Opens an email to support with what's needed to look the problem up. */
export function reportProblemUrl({ app, version, userId }: { app: string; version: string; userId?: string }): string {
  const body = `What happened?\n\n\nWhat did you expect?\n\n\n---\nApp: ${app} ${version}\nUser: ${userId ?? "signed out"}`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Problem in Mogoj")}&body=${encodeURIComponent(body)}`;
}
