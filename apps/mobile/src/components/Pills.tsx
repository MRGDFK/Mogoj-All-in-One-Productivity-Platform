import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "./Text";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import type { Task } from "@mogoj/shared";
import { shouldBreathe, tagStyle } from "../lib/pills";
import { colors, radius } from "../lib/theme";

const LABELS: Record<Task["priority"], string> = { low: "Low", medium: "Medium", high: "High", critical: "Critical" };

/**
 * Priority pill. Critical items "breathe" until finished, like the web's .breathe-critical:
 * the whole pill fades 1 → 0.3 → 1 over 2.6s while a red ring + glow pulses 1 → 0.35.
 * The glow sits outside the pill, so never put this inside an overflow-hidden container edge.
 */
export function PriorityPill({ priority, status }: { priority: Task["priority"]; status?: string | null }) {
  const breathe = shouldBreathe(priority, status);
  const reduced = useReducedMotion();
  const t = useSharedValue(0);

  useEffect(() => {
    if (breathe && !reduced) {
      t.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.ease) }), -1, true);
    } else {
      cancelAnimation(t);
      t.value = 0;
    }
    return () => cancelAnimation(t);
  }, [breathe, reduced, t]);

  const fade = useAnimatedStyle(() => ({ opacity: 1 - 0.7 * t.value }));
  const glow = useAnimatedStyle(() => ({ opacity: 1 - 0.65 * t.value }));
  const critical = priority === "critical";

  return (
    <Animated.View
      accessibilityLabel={`${LABELS[priority]} priority`}
      style={[s.pill, critical ? s.critical : s.normal, breathe && fade]}
    >
      {breathe ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.glow, glow]} /> : null}
      <View style={[s.dot, { backgroundColor: colors.prio[priority] }]} />
      <Text style={[s.text, { color: critical ? "#fca5a5" : colors.muted }]}>{LABELS[priority]}</Text>
    </Animated.View>
  );
}

export function TagChip({ name, color }: { name: string; color: string }) {
  const c = tagStyle(color);
  return (
    <View style={[s.tag, { backgroundColor: c.bg, borderColor: c.border }]}>
      <Text style={[s.tagText, { color: c.text }]} numberOfLines={1}>
        {name}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 22,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
  },
  normal: { backgroundColor: "rgba(255,255,255,0.06)" },
  critical: { backgroundColor: "rgba(239,68,68,0.1)" },
  glow: {
    borderRadius: radius.pill,
    boxShadow: "0 0 0 1px rgba(229,72,77,0.7), 0 0 14px 2px rgba(229,72,77,0.55)",
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  text: { fontSize: 12, fontWeight: "600" },
  tag: { height: 22, paddingHorizontal: 7, borderRadius: 6, borderWidth: 1, justifyContent: "center", maxWidth: 160 },
  tagText: { fontSize: 11, fontWeight: "600" },
});
