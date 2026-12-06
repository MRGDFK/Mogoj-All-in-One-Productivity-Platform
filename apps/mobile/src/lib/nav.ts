import type { Ionicons } from "@expo/vector-icons";

type IconName = keyof typeof Ionicons.glyphMap;

export interface PanelItem {
  key: string;
  label: string;
  href: "/my-day" | "/inbox" | "/home" | "/tasks" | "/projects" | "/areas" | "/resources" | "/archive";
  icon: IconName;
}

/** The side panel's destinations, in the web sidebar's order (apps/web/components/layout/Sidebar.tsx). */
export const PANEL_ITEMS: PanelItem[] = [
  { key: "my-day", label: "My Day", href: "/my-day", icon: "sunny-outline" },
  { key: "inbox", label: "Inbox", href: "/inbox", icon: "file-tray-outline" },
  { key: "hq", label: "HQ", href: "/home", icon: "grid-outline" },
  { key: "tasks", label: "Tasks", href: "/tasks", icon: "checkbox-outline" },
  { key: "projects", label: "Projects", href: "/projects", icon: "folder-outline" },
  { key: "areas", label: "Areas", href: "/areas", icon: "compass-outline" },
  { key: "resources", label: "Resources", href: "/resources", icon: "document-text-outline" },
  { key: "archive", label: "Archive", href: "/archive", icon: "archive-outline" },
];

/** Which panel entry to highlight for a route (detail screens light up their section). */
export function activePanelKey(pathname: string): string | null {
  if (pathname === "/" || pathname === "/home") return "hq";
  if (pathname === "/settings") return "settings";
  const section = pathname.split("/")[1];
  return PANEL_ITEMS.find((i) => i.href === `/${section}`)?.key ?? null;
}
