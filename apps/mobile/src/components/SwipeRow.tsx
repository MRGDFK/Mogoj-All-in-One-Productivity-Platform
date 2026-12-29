import { useMemo, useRef, type ReactNode } from "react";
import { PanResponder, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { colors, space, type } from "../lib/theme";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

export interface SwipeAction {
  icon: IconName;
  label: string;
  color: string;
  run: () => void;
}

/** How far a finger must travel before letting go does something. */
const COMMIT = 84;
const MAX = 132;
const SETTLE = { damping: 24, stiffness: 300 } as const;

/**
 * A row you can push aside: right for one action, left for another. The action shows behind it and
 * fills with colour once letting go will run it. A shortcut only: every action is in the row's menu too.
 */
export function SwipeRow({ right, left, children }: { right: SwipeAction; left: SwipeAction; children: ReactNode }) {
  const x = useSharedValue(0);
  const actions = useRef({ right, left });
  actions.current = { right, left };

  const pan = useMemo(() => {
    let armed = false;
    return PanResponder.create({
      // Clearly sideways only, so the list under it still scrolls
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.8,
      onPanResponderGrant: () => (armed = false),
      onPanResponderMove: (_, g) => {
        x.value = Math.max(-MAX, Math.min(MAX, g.dx));
        const now = Math.abs(g.dx) >= COMMIT;
        if (now !== armed) void Haptics.selectionAsync();
        armed = now;
      },
      onPanResponderRelease: (_, g) => {
        x.value = withSpring(0, SETTLE);
        if (g.dx >= COMMIT) actions.current.right.run();
        else if (g.dx <= -COMMIT) actions.current.left.run();
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: () => (x.value = withSpring(0, SETTLE)),
    });
  }, [x]);

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View {...pan.panHandlers}>
      <Behind action={right} x={x} side="left" />
      <Behind action={left} x={x} side="right" />
      <Animated.View style={slide}>{children}</Animated.View>
    </View>
  );
}

function Behind({ action, x, side }: { action: SwipeAction; x: SharedValue<number>; side: "left" | "right" }) {
  const sign = side === "left" ? 1 : -1;
  // Only as wide as the gap the row leaves, so the row itself needs no solid background
  const gap = useAnimatedStyle(() => ({ width: Math.max(0, x.value * sign) }));
  const fill = useAnimatedStyle(() => ({ opacity: x.value * sign >= COMMIT ? 1 : 0.35 }));
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[s.behind, side === "left" ? { left: 0 } : { right: 0 }, gap]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: action.color }, fill]} />
      <View style={[s.action, side === "left" ? { left: 0 } : { right: 0 }]}>
        <Icon name={action.icon} size={20} color={colors.background} />
        <Text style={[type.micro, { color: colors.background, fontWeight: "600" }]} numberOfLines={1}>
          {action.label}
        </Text>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  behind: { position: "absolute", top: 0, bottom: 0, overflow: "hidden" },
  action: { position: "absolute", top: 0, bottom: 0, width: COMMIT, alignItems: "center", justifyContent: "center", gap: space.xs / 2 },
});
