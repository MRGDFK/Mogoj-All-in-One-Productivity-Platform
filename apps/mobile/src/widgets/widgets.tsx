import { FlexWidget, SvgWidget, TextWidget } from "react-native-android-widget";
import type { WidgetModel } from "../lib/widgetModel";

// Frosted graphite, as solid colours (widgets can't blur). Mirrors src/lib/theme.ts.
const C = {
  top: "#1a1d24",
  bottom: "#0f1116",
  border: "rgba(255, 255, 255, 0.1)",
  fg: "#ececef",
  muted: "#8b8f99",
  brand: "#7c9cff",
  ink: "#0a0b0e",
  red: "#e5484d",
  prio: { low: "#3fb27f", medium: "#d9a13b", high: "#ec7a3c", critical: "#e5484d" },
} as const;

// The floating capture screen (CaptureActivity, plugins/withCaptureActivity.js)
export const CAPTURE_URI = "mogoj-capture://open";
const PLUS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`;

const surface = {
  height: "match_parent",
  width: "match_parent",
  borderRadius: 24,
  borderWidth: 1,
  borderColor: C.border,
  backgroundGradient: { from: C.top, to: C.bottom, orientation: "TOP_BOTTOM" },
} as const;

function PlusDisc({ size }: { size: number }) {
  return (
    <FlexWidget style={{ height: size, width: size, borderRadius: size / 2, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" }}>
      <SvgWidget svg={PLUS} style={{ height: size * 0.5, width: size * 0.5 }} />
    </FlexWidget>
  );
}

/** 2×1: one tap to capture. */
export function CaptureWidget({ inbox }: { inbox: number }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: CAPTURE_URI }}
      accessibilityLabel="Quick capture"
      style={{ ...surface, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, flexGap: 12 }}
    >
      <PlusDisc size={36} />
      <FlexWidget style={{ flex: 1 }}>
        <TextWidget text="Quick capture" style={{ fontSize: 15, fontWeight: "600", color: C.fg }} maxLines={1} truncate="END" />
        <TextWidget text={inbox > 0 ? `${inbox} in inbox` : "Into your inbox"} style={{ fontSize: 12, color: C.muted }} maxLines={1} />
      </FlexWidget>
    </FlexWidget>
  );
}

/** 4×2: today's open tasks, the inbox count and a capture button. */
export function TodayWidget({ model }: { model: WidgetModel }) {
  return (
    <FlexWidget style={{ ...surface, padding: 14, flexGap: 8 }}>
      <FlexWidget style={{ width: "match_parent", flexDirection: "row", alignItems: "center" }}>
        <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: "mogoj://home" }} style={{ flex: 1 }}>
          <TextWidget text="Today" style={{ fontSize: 16, fontWeight: "600", color: C.fg }} />
          <TextWidget text={model.headline} style={{ fontSize: 12, color: C.muted }} maxLines={1} />
        </FlexWidget>
        <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: CAPTURE_URI }} accessibilityLabel="Quick capture">
          <PlusDisc size={34} />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget style={{ width: "match_parent", flex: 1, flexGap: 6 }}>
        {model.tasks.map((t) => (
          <FlexWidget
            key={t.id}
            clickAction="OPEN_URI"
            clickActionData={{ uri: "mogoj://home" }}
            style={{ width: "match_parent", flexDirection: "row", alignItems: "center", flexGap: 8 }}
          >
            <FlexWidget style={{ height: 8, width: 8, borderRadius: 4, backgroundColor: C.prio[t.priority] }} />
            <TextWidget text={t.title} style={{ fontSize: 13, color: C.fg }} maxLines={1} truncate="END" />
            {t.overdue ? <TextWidget text="Overdue" style={{ fontSize: 11, color: C.red }} /> : null}
          </FlexWidget>
        ))}
      </FlexWidget>

      <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: "mogoj://inbox" }} style={{ flexDirection: "row" }}>
        <TextWidget text={model.state === "empty" ? "Tap to open Mogoj" : `Inbox · ${model.inbox}`} style={{ fontSize: 12, color: C.muted }} />
      </FlexWidget>
    </FlexWidget>
  );
}
