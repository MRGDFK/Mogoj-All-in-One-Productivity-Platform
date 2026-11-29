// Ported from apps/web/lib/priorityBreath.ts and apps/web/lib/tagColors.ts.

// Task "done" and project "completed"/"archived": nothing urgent left, so the label stays red but still.
const FINISHED = new Set(["done", "completed", "archived"]);

/** Critical items breathe everywhere they appear, until they're finished. */
export function shouldBreathe(priority: string, status?: string | null): boolean {
  return priority === "critical" && !(status && FINISHED.has(status));
}

export interface TagStyle {
  bg: string;
  text: string;
  border: string;
}

const GRAY: TagStyle = { bg: "rgba(255,255,255,0.05)", text: "#8b8f99", border: "rgba(255,255,255,0.08)" };

// The web's Tailwind tag colours: <c>-500 at 10% fill / 20% border, <c>-400 text.
const TAG_COLORS: Record<string, TagStyle> = {
  gray: GRAY,
  blue: { bg: "rgba(59,130,246,0.1)", text: "#60a5fa", border: "rgba(59,130,246,0.2)" },
  emerald: { bg: "rgba(16,185,129,0.1)", text: "#34d399", border: "rgba(16,185,129,0.2)" },
  amber: { bg: "rgba(245,158,11,0.1)", text: "#fbbf24", border: "rgba(245,158,11,0.2)" },
  rose: { bg: "rgba(244,63,94,0.1)", text: "#fb7185", border: "rgba(244,63,94,0.2)" },
};

/** Tag colour name → colours; unknown values (old class-string tags) fall back to gray. */
export function tagStyle(colorName: string): TagStyle {
  return TAG_COLORS[colorName] ?? GRAY;
}
