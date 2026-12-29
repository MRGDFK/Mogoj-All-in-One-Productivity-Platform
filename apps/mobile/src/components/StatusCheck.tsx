import { useEffect, useRef } from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import type { Task } from "@mogoj/shared";
import { colors, TOUCH } from "../lib/theme";
import { Icon, type IconName } from "./Icon";

export const STATUS_ICON: Record<Task["status"], { icon: IconName; color: string }> = {
  todo: { icon: "circle", color: colors.muted },
  in_progress: { icon: "circle-dot", color: colors.brand },
  in_review: { icon: "circle-dashed", color: colors.prio.medium },
  done: { icon: "circle-check", color: colors.prio.low },
};

/** The tick in front of a task. Its shape also tells what is in progress or in review. */
export function StatusCheck({ status, title, size = 22, onPress }: { status: Task["status"]; title: string; size?: number; onPress: () => void }) {
  const done = status === "done";
  const scale = useSharedValue(1);
  const reduced = useReducedMotion();
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current && !reduced) scale.value = withSequence(withTiming(0.7, { duration: 70 }), withSpring(1, { damping: 9, stiffness: 320 }));
    was.current = done;
  }, [done, reduced, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const { icon, color } = STATUS_ICON[status];
  return (
    <Pressable
      onPress={() => {
        void Haptics.impactAsync(done ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={title}
      style={s.hit}
    >
      <Animated.View style={pop}>
        <Icon name={icon} size={size} color={color} />
      </Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({ hit: { width: TOUCH, minHeight: TOUCH, alignItems: "center", justifyContent: "center" } });
