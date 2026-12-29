import { Easing } from "react-native-reanimated";
import type { TextStyle, ViewStyle } from "react-native";

/** Embedded by the expo-font plugin in app.json, weights 200 and 400 to 700. */
export const FONT = "Geist";

// "Frosted graphite", ported from apps/web/app/globals.css.
export const colors = {
  background: "#0a0b0e",
  backgroundTop: "#12141b",
  foreground: "#ececef",
  muted: "#8b8f99",
  card: "rgba(255,255,255,0.035)",
  cardPressed: "rgba(255,255,255,0.07)",
  well: "rgba(0,0,0,0.4)",
  border: "rgba(255,255,255,0.10)",
  hairline: "rgba(255,255,255,0.08)",
  highlight: "rgba(255,255,255,0.09)",
  overlay: "#181b22",
  /** The one filled button on a screen, as on the web: light on dark. Brand blue marks state, links and today. */
  primary: "#ececef",
  brand: "#7c9cff",
  brandSoft: "rgba(124,156,255,0.15)",
  destructive: "#e5484d",
  /** Red text: the fill red is only 4.4:1 on the background, too faint to read small. */
  error: "#f2777a",
  prio: {
    low: "#3fb27f",
    medium: "#d9a13b",
    high: "#ec7a3c",
    critical: "#e5484d",
  },
} as const;

/**
 * The web's surface recipes (globals.css `glass`, `glass-overlay`, `glass-frost`, card rows).
 * Floating surfaces (overlay, frost) are solid: on Android the web's 98% still let page text ghost
 * through (seen on device), so they use the web's own no-blur fallback colours. The glass look
 * comes from the edge and the inner highlight.
 */
export const surfaces = {
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05)",
  },
  glass: {
    backgroundColor: "rgba(20,22,27,0.58)",
    borderColor: colors.hairline,
    borderWidth: 1,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.09), 0 8px 32px rgba(0,0,0,0.35)",
  },
  overlay: {
    backgroundColor: colors.overlay,
    borderColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.1), 0 24px 64px rgba(0,0,0,0.5)",
  },
  frost: {
    backgroundColor: "#14161b",
    borderColor: colors.hairline,
    borderWidth: 1,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.09), 0 8px 32px rgba(0,0,0,0.45)",
  },
  well: {
    backgroundColor: colors.well,
    borderColor: colors.border,
    borderWidth: 1,
    boxShadow: "inset 0 1px 2px rgba(0,0,0,0.4)",
  },
} satisfies Record<string, ViewStyle>;

/** The type scale. Six roles cover every screen; reach for one of these before setting a size. */
export const type = {
  title: { fontSize: 22, lineHeight: 28, fontWeight: "600", letterSpacing: -0.4 },
  heading: { fontSize: 17, lineHeight: 24, fontWeight: "600", letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 23 },
  label: { fontSize: 15, lineHeight: 20, fontWeight: "500" },
  meta: { fontSize: 13, lineHeight: 18 },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: "500" },
} satisfies Record<string, TextStyle>;

/** --ease-soft and --dur-fast/base/slow. */
export const motion = {
  fast: 120,
  base: 200,
  slow: 320,
  ease: Easing.bezier(0.22, 1, 0.36, 1),
} as const;

export const radius = { sm: 12, md: 16, lg: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
/** Android's smallest comfortable touch target. */
export const TOUCH = 48;
