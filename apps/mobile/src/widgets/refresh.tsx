import { Platform } from "react-native";
import type { HQDashboard } from "@mogoj/shared";
import { localDayKey } from "../lib/deadline";
import { widgetModel } from "../lib/widgetModel";
import { CaptureWidget, TodayWidget } from "./widgets";

/** Redraw the home-screen widgets from data the app already has (called when Home loads). */
export function refreshWidgets(data: HQDashboard) {
  if (Platform.OS !== "android") return;
  try {
    // Loaded lazily: importing it calls TurboModuleRegistry.getEnforcing, which throws in Expo Go
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requestWidgetUpdate } = require("react-native-android-widget") as typeof import("react-native-android-widget");
    const model = widgetModel(data, localDayKey());
    void requestWidgetUpdate({ widgetName: "Today", renderWidget: () => <TodayWidget model={model} /> }).catch(() => {});
    void requestWidgetUpdate({ widgetName: "Capture", renderWidget: () => <CaptureWidget inbox={model.inbox} /> }).catch(() => {});
  } catch {
    // No widget support in this runtime
  }
}
