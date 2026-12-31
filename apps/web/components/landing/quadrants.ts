import { Archive, Compass, FileText, FolderKanban, type LucideIcon } from "lucide-react";
import type { Quadrant } from "@mogoj/shared";

export const PLACES: Record<Quadrant, { name: string; icon: LucideIcon }> = {
  projects: { name: "Projects", icon: FolderKanban },
  areas: { name: "Areas", icon: Compass },
  resources: { name: "Resources", icon: FileText },
  archive: { name: "Archive", icon: Archive },
};
export const PLACE_ORDER = ["projects", "areas", "resources", "archive"] as const satisfies readonly Quadrant[];

/** The page's colour rule is the logo's: one place is lit in the brand blue, the rest are graphite. */
export const LIT_AT_REST: Quadrant = "projects";
/** Text that reads on a lit (blue) or an unlit (graphite) place */
export const textOn = (lit: boolean) => (lit ? "var(--ink)" : "#fff");

/** How far each piece sits from its place while the mark is still open, in mark units (it is 704 wide). */
export const APART = 26;
export const MARK_UNITS = 704;
