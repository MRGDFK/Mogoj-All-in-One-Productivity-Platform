import { useEffect, useState, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { colors, motion, radius, space, surfaces } from "../lib/theme";

// Expo Go's dev-menu button sits top-right; installed builds don't have it, so titles get the full row
const IN_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Glowing progress track (0..1); the fill eases to its value, from empty on first show. */
export function Progress({ value }: { value: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = withTiming(value, { duration: motion.slow * 2, easing: motion.ease });
  }, [value, w]);
  const fill = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, fill]} />
    </View>
  );
}

/** Space the floating tab bar takes at the bottom of every tab screen. */
export function useBottomInset() {
  return useSafeAreaInsets().bottom + 112;
}

/** Liquid-glass sheen: the faint light along the top of every glass surface. */
function Sheen() {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={["rgba(255,255,255,0.06)", "rgba(255,255,255,0)"]}
      style={[StyleSheet.absoluteFill, { bottom: "45%" }]}
    />
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.card, style]}>
      <Sheen />
      {children}
    </View>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Glass card that answers touch the way the web's cursor spotlight answers hover: a soft blue glow
 * blooms where the finger lands, the surface brightens and settles back with a slight scale.
 */
export function PressableCard({
  children,
  style,
  onPressIn,
  onPressOut,
  ...props
}: PressableProps & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [at, setAt] = useState({ x: 0, y: 0 });
  const glow = useSharedValue(0);
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));

  return (
    <AnimatedPressable
      {...props}
      onPressIn={(e: GestureResponderEvent) => {
        setAt({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY });
        glow.value = withTiming(1, { duration: motion.fast, easing: motion.ease });
        scale.value = withSpring(0.985, { damping: 18, stiffness: 320 });
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        glow.value = withTiming(0, { duration: motion.slow, easing: motion.ease });
        scale.value = withSpring(1, { damping: 16, stiffness: 260 });
        onPressOut?.(e);
      }}
      style={[styles.card, anim, style]}
    >
      <Sheen />
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          glowStyle,
          {
            backgroundColor: "rgba(255,255,255,0.025)",
            experimental_backgroundImage: `radial-gradient(260px circle at ${at.x}px ${at.y}px, rgba(124,156,255,0.16), transparent 65%)`,
          },
        ]}
      />
      {children}
    </AnimatedPressable>
  );
}

export function Button({
  label,
  onPress,
  disabled,
  tone = "brand",
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: "brand" | "plain" | "danger";
  icon?: ReactNode;
}) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => (scale.value = withSpring(0.97, { damping: 18, stiffness: 320 }))}
      onPressOut={() => (scale.value = withSpring(1, { damping: 16, stiffness: 260 }))}
      style={[
        styles.button,
        tone === "brand" && styles.buttonBrand,
        tone === "danger" && styles.buttonDanger,
        disabled && styles.disabled,
        icon ? { flexDirection: "row", gap: space.sm } : null,
        anim,
      ]}
    >
      {icon}
      <Text
        style={[styles.buttonText, tone === "brand" && styles.buttonTextBrand, tone === "danger" && { color: colors.destructive }]}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

/** Selectable pill (status, priority, area, type…). Selection eases in and gives a light haptic tick. */
export function Chip({
  label,
  selected,
  onPress,
  dot,
  icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  dot?: string;
  icon?: ReactNode;
}) {
  const on = useSharedValue(selected ? 1 : 0);
  on.value = withTiming(selected ? 1 : 0, { duration: motion.base, easing: motion.ease });
  const fill = useAnimatedStyle(() => ({ opacity: on.value }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [styles.chip, pressed && { transform: [{ scale: 0.97 }] }]}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.chipFill, fill]} />
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      {icon}
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

/** Tab screen: graphite gradient backdrop, large title row (with an optional right slot), content below. */
export function Screen({
  title,
  subtitle,
  right,
  onBack,
  titleLines = 1,
  children,
}: {
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  /** Detail screens let a long title wrap (up to this many lines) instead of cutting it off. */
  titleLines?: number;
  /** Pushed screens (Settings, Areas, Resources...): a back chevron before the title. */
  onBack?: boolean;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={styles.screen}>
      <LinearGradient colors={[colors.backgroundTop, colors.background]} locations={[0, 0.55]} style={StyleSheet.absoluteFill} />
      <View style={{ flex: 1, paddingTop: insets.top + space.md, paddingHorizontal: space.lg }}>
        {title ? (
          <View style={[styles.titleRow, IN_EXPO_GO && { paddingRight: 64 }]}>
            {onBack ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))}
                hitSlop={8}
                style={({ pressed }) => [styles.back, pressed && { backgroundColor: colors.cardPressed }]}
              >
                <Ionicons name="chevron-back" size={22} color={colors.foreground} />
              </Pressable>
            ) : null}
            <View style={{ flexShrink: 1, flexGrow: 1, gap: 2 }}>
              <Text style={styles.title} accessibilityRole="header" numberOfLines={titleLines}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.muted} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {right}
          </View>
        ) : null}
        {children}
      </View>
    </View>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {hint ? <Text style={[styles.muted, { textAlign: "center" }]}>{hint}</Text> : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: space.lg,
    minHeight: 44,
    gap: space.sm,
  },
  back: {
    width: 40,
    height: 40,
    marginLeft: -space.sm,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  card: { ...surfaces.card, borderRadius: radius.md, padding: space.lg, overflow: "hidden" },
  track: { height: 6, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.4)", overflow: "hidden" },
  fill: { height: "100%", borderRadius: 3, backgroundColor: colors.brand, boxShadow: "0 0 10px rgba(124,156,255,0.6)" },
  disabled: { opacity: 0.45 },
  button: {
    minHeight: 50,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderColor: colors.border,
    borderWidth: 1,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
  },
  buttonBrand: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35), 0 8px 24px rgba(0,0,0,0.4), 0 0 28px -6px rgba(124,156,255,0.6)",
  },
  buttonDanger: { borderColor: "rgba(229,72,77,0.5)", backgroundColor: "rgba(229,72,77,0.08)" },
  buttonText: { color: colors.foreground, fontSize: 16, fontWeight: "600" },
  buttonTextBrand: { color: colors.background },
  chip: {
    minHeight: 40,
    paddingHorizontal: space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.03)",
    borderColor: colors.border,
    borderWidth: 1,
    overflow: "hidden",
  },
  chipFill: {
    backgroundColor: colors.brandSoft,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: "rgba(124,156,255,0.55)",
    boxShadow: "0 0 18px -4px rgba(124,156,255,0.55)",
  },
  chipText: { color: colors.muted, fontSize: 15, fontWeight: "500" },
  chipTextOn: { color: colors.foreground },
  dot: { width: 8, height: 8, borderRadius: 4 },
  input: {
    ...surfaces.well,
    minHeight: 50,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    color: colors.foreground,
    fontSize: 16,
  },
  title: { color: colors.foreground, fontSize: 30, fontWeight: "700", letterSpacing: -0.5 },
  text: { color: colors.foreground, fontSize: 16, lineHeight: 22 },
  muted: { color: colors.muted, fontSize: 14 },
  error: { color: colors.destructive, fontSize: 14 },
  section: { color: colors.muted, fontSize: 13, fontWeight: "600", letterSpacing: 0.2 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.sm, paddingVertical: 80 },
  emptyTitle: { color: colors.foreground, fontSize: 18, fontWeight: "600" },
});
