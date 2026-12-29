import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, motion, radius, space, surfaces, TOUCH, type } from "../lib/theme";
import { Text } from "./Text";

export interface Snack {
  id: number;
  message: string;
  undo?: () => void;
}

const SHOWN_MS = 5000;

/** What just happened, with a way back. Sits above the tab bar and leaves by itself. */
export function Snackbar({ snack, raised, onDone }: { snack: Snack | null; raised: boolean; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const id = snack?.id;
  useEffect(() => {
    if (id === undefined) return;
    const t = setTimeout(onDone, SHOWN_MS);
    return () => clearTimeout(t);
  }, [id, onDone]);
  if (!snack) return null;
  return (
    <View pointerEvents="box-none" style={[s.anchor, { bottom: insets.bottom + (raised ? 92 : space.lg) }]}>
      <Animated.View
        key={snack.id}
        entering={FadeInDown.duration(motion.base).easing(motion.ease)}
        exiting={FadeOutDown.duration(motion.fast)}
        accessibilityLiveRegion="polite"
        style={s.bar}
      >
        <Text style={[type.label, { color: colors.foreground, flex: 1 }]} numberOfLines={2}>
          {snack.message}
        </Text>
        {snack.undo ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              snack.undo?.();
              onDone();
            }}
            style={({ pressed }) => [s.undo, pressed && { opacity: 0.6 }]}
          >
            <Text style={[type.label, { color: colors.brand, fontWeight: "600" }]}>Undo</Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  anchor: { position: "absolute", left: space.md, right: space.md },
  bar: { ...surfaces.overlay, boxShadow: "0 6px 16px rgba(0,0,0,0.35)", minHeight: 52, flexDirection: "row", alignItems: "center", paddingLeft: space.lg, paddingRight: space.xs, borderRadius: radius.md },
  undo: { minHeight: TOUCH, minWidth: 64, alignItems: "center", justifyContent: "center", paddingHorizontal: space.md },
});
