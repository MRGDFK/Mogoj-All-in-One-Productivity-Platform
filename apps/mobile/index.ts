// App entry: Expo Router's own entry, plus the two extra roots Android uses outside the main screen.
import "./src/lib/errorReporting";
import "expo-router/entry";
import { AppRegistry } from "react-native";
import { FloatingCapture } from "./src/capture/FloatingCapture";

// CaptureActivity's component (plugins/withCaptureActivity.js)
AppRegistry.registerComponent("capture", () => FloatingCapture);

try {
  // Home-screen widgets: the native module only exists in an installed build, not in Expo Go
  const { registerWidgetTaskHandler } = require("react-native-android-widget") as typeof import("react-native-android-widget");
  const { widgetTaskHandler } = require("./src/widgets/handler") as typeof import("./src/widgets/handler");
  registerWidgetTaskHandler(widgetTaskHandler);
} catch {
  // No widget support in this runtime
}
