import { useEffect } from "react";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";

/** A bell that swings once when it appears: the mark of a reminder that has rung. Still under reduced motion. */
export function RingingBell({ size, color }: { size: number; color: string }) {
  const r = useSharedValue(0);
  useEffect(() => {
    const t = (deg: number) =>
      withTiming(deg, { duration: 110, reduceMotion: ReduceMotion.System });
    r.value = withSequence(t(16), t(-14), t(10), t(-6), t(3), t(0));
  }, [r]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return (
    <Animated.View style={style}>
      <Ionicons name="notifications" size={size} color={color} />
    </Animated.View>
  );
}
