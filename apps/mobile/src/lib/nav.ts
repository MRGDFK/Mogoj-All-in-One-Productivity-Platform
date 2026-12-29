import type { IconName } from "../components/Icon";

export interface PanelItem {
  key: string;
  label: string;
  href: "/my-day" | "/areas" | "/resources" | "/archive" | "/logbook";
  icon: IconName;
}

/** The side panel: the web sidebar's destinations, in its order, minus the four that have a tab of their own. */
export const PANEL_ITEMS: PanelItem[] = [
  { key: "my-day", label: "My Day", href: "/my-day", icon: "sun" },
  { key: "areas", label: "Areas", href: "/areas", icon: "compass" },
  { key: "resources", label: "Resources", href: "/resources", icon: "file-text" },
  { key: "archive", label: "Archive", href: "/archive", icon: "archive" },
  { key: "logbook", label: "Logbook", href: "/logbook", icon: "book-open" },
];

/** Which panel entry to highlight for a route (detail screens light up their section). */
export function activePanelKey(pathname: string): string | null {
  if (pathname === "/settings") return "settings";
  const section = pathname.split("/")[1];
  return PANEL_ITEMS.find((i) => i.href === `/${section}`)?.key ?? null;
}
