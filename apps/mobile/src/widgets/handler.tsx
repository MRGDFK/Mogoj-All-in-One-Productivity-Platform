import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import Storage from "expo-sqlite/kv-store";
import type { HQDashboard } from "@mogoj/shared";
import { createApiClient } from "../lib/apiClient";
import { API_URL } from "../lib/config";
import { secureTokens } from "../lib/session";
import { localDayKey } from "../lib/deadline";
import { widgetModel } from "../lib/widgetModel";
import { CaptureWidget, TodayWidget } from "./widgets";

const TIMEOUT_MS = 8000;

/** Fresh data when we can get it, else the app's last cached copy, else nothing (signed out). */
async function loadDashboard(): Promise<HQDashboard | null> {
  if (!(await secureTokens.get())) return null;
  const api = createApiClient({ baseUrl: API_URL, fetch, tokens: secureTokens, onSessionExpired: () => {} });
  try {
    const fresh = await Promise.race([
      api.request<HQDashboard>("GET", "/dashboard"),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS)),
    ]);
    await Storage.setItem("mogoj.dashboard", JSON.stringify(fresh));
    return fresh;
  } catch {
    const cached = await Storage.getItem("mogoj.dashboard");
    return cached ? (JSON.parse(cached) as HQDashboard) : null;
  }
}

/** Headless: Android calls this to draw a widget when it's added, resized or due for its 30-minute update. */
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  // Taps open links (OPEN_URI) natively, so clicks and deletes need no work here
  if (widgetAction === "WIDGET_CLICK" || widgetAction === "WIDGET_DELETED") return;
  const model = widgetModel(await loadDashboard(), localDayKey());
  renderWidget(widgetInfo.widgetName === "Capture" ? <CaptureWidget inbox={model.inbox} /> : <TodayWidget model={model} />);
}
