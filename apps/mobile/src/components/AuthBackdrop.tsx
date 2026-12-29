import { useEffect } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, type SharedValue } from "react-native-reanimated";
import { QUADRANTS, type Point, type Quadrant } from "@mogoj/shared";
import { MARK_PATHS, MARK_VIEWBOX } from "../lib/mogojMarkPaths";
import { colors } from "../lib/theme";

// Same scene as apps/web/components/auth/AuthStage.tsx: the mark in four loose pieces that lean and light up
// towards the finger, and close into the whole mark as the form fills in.

const SPRING = { stiffness: 60, damping: 18, mass: 1 } as const;
/** The mark's own units (its viewBox is 704 wide), so distances match the web. */
const UNITS = 704;
const LOOSE: Record<Quadrant, { apart: number; turn: number; follow: number }> = {
  projects: { apart: 64, turn: -7, follow: 40 },
  areas: { apart: 52, turn: 9, follow: 24 },
  resources: { apart: 56, turn: 6, follow: 30 },
  archive: { apart: 70, turn: -5, follow: 18 },
};
const FOLLOW_WHOLE = 14;

/** `touch` is the finger, -1..1 from the screen's centre (0,0 when lifted); `progress` is how much of the form is ready. */
export function AuthBackdrop({ touch, progress }: { touch: SharedValue<Point>; progress: number }) {
  const { width, height } = useWindowDimensions();
  const size = Math.min(Math.max(460, Math.min(width, height) * 0.76), 760);
  const reduced = useReducedMotion();
  const together = useSharedValue(0);

  useEffect(() => {
    together.value = reduced ? progress : withSpring(progress, SPRING);
  }, [progress, reduced, together]);

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, s.center]}>
      <View style={{ width: size, height: size }}>
        {(Object.keys(QUADRANTS) as Quadrant[]).map((name) => (
          <Piece key={name} name={name} size={size} touch={touch} together={together} still={reduced} />
        ))}
      </View>
    </View>
  );
}

function Piece({
  name,
  size,
  touch,
  together,
  still,
}: {
  name: Quadrant;
  size: number;
  touch: SharedValue<Point>;
  together: SharedValue<number>;
  still: boolean;
}) {
  const at = QUADRANTS[name];
  const { apart, turn, follow } = LOOSE[name];
  const lit = name === "projects";
  const unit = size / UNITS;

  const place = useAnimatedStyle(() => {
    const loose = 1 - together.value;
    const lean = still ? 0 : FOLLOW_WHOLE + (follow - FOLLOW_WHOLE) * loose;
    return {
      transform: [
        { translateX: (at.x * apart * loose + touch.value.x * lean) * unit },
        { translateY: (at.y * apart * loose + touch.value.y * lean) * unit },
        { rotate: `${turn * loose}deg` },
      ],
    };
  });
  const light = useAnimatedStyle(() => {
    // quadrantLight() from @mogoj/shared, inlined because this runs on the UI thread
    const near = Math.min(1, Math.max(0, (touch.value.x * at.x + touch.value.y * at.y) / 2));
    return { opacity: lit ? 0.08 + near * 0.12 + together.value * 0.1 : near };
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `${50 + at.x * 25}% ${50 + at.y * 25}%` }, place]}>
      <Svg width={size} height={size} viewBox={MARK_VIEWBOX}>
        <Path d={MARK_PATHS[name]} fill="rgba(255,255,255,0.025)" stroke="rgba(255,255,255,0.07)" strokeWidth={1.5} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, light]}>
        <Svg width={size} height={size} viewBox={MARK_VIEWBOX}>
          <Path
            d={MARK_PATHS[name]}
            fill={lit ? colors.brand : "rgba(255,255,255,0.07)"}
            stroke={lit ? colors.brand : "rgba(255,255,255,0.22)"}
            strokeWidth={1.5}
          />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({ center: { alignItems: "center", justifyContent: "center", overflow: "hidden" } });
