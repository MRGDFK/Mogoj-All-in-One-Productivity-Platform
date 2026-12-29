import type { ComponentProps } from "react";
import { StyleSheet, Text as RNText, TextInput as RNTextInput } from "react-native";
import { FONT } from "../lib/theme";

// The app's face is Geist, like the web's. React Native has no way to set a default font, so screens
// import Text and TextInput from here instead of from react-native. Weights come from the font family
// set up in app.json; Expo Go has no such family and falls back to the system font.

export function Text({ style, ...props }: ComponentProps<typeof RNText>) {
  return <RNText {...props} style={[s.face, style]} />;
}

export function TextInput({ style, ...props }: ComponentProps<typeof RNTextInput>) {
  return <RNTextInput {...props} style={[s.face, style]} />;
}

const s = StyleSheet.create({ face: { fontFamily: FONT } });
