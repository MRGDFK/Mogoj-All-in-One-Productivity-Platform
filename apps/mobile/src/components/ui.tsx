import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { magnetOffset, type Box } from "@mogoj/shared";
import { colors, FONT, motion, radius, space, surfaces, TOUCH, type as scale } from "../lib/theme";
import { Icon, type IconName } from "./Icon";
import { usePanel } from "./SidePanel";
import { Text } from "./Text";

// Expo Go's dev-menu button sits top-right; installed builds don't have it, so titles get the full row
const IN_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Thin progress track (0..1); starts at its value and eases when that changes. */
export function Progress({ value }: { value: number }) {
  const w = useSharedValue(value);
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

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.card, style]}>{children}</View>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
/** Same feel as the web's SPRING_MAGNET: quick to follow, settles without wobbling. */
const MAGNET_SPRING = { stiffness: 300, damping: 26, mass: 0.7 } as const;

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
  magnetic = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: "brand" | "plain" | "danger";
  icon?: ReactNode;
  /** Leans towards the finger while it is held, like the web's MagneticButton does for the mouse. */
  magnetic?: boolean;
}) {
  const scale = useSharedValue(1);
  const lean = useSharedValue({ x: 0, y: 0 });
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateX: lean.value.x }, { translateY: lean.value.y }, { scale: scale.value }],
  }));
  const labelAnim = useAnimatedStyle(() => ({ transform: [{ translateX: lean.value.x * 0.4 }, { translateY: lean.value.y * 0.4 }] }));
  const reduced = useReducedMotion();
  const ref = useRef<ComponentRef<typeof Pressable>>(null);
  // Where the button sits on screen, measured once per touch, because it moves while it leans.
  const box = useRef<Box | null>(null);
  const held = useRef(false);

  const follow = (e: GestureResponderEvent) => {
    if (box.current) lean.value = withSpring(magnetOffset({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }, box.current), MAGNET_SPRING);
  };
  const release = () => {
    held.current = false;
    box.current = null;
    lean.value = withSpring({ x: 0, y: 0 }, MAGNET_SPRING);
  };
  const magnet =
    magnetic && !reduced
      ? {
          onTouchStart: (e: GestureResponderEvent) => {
            if (disabled) return;
            held.current = true;
            const { pageX, pageY } = e.nativeEvent;
            ref.current?.measure((_x, _y, width, height, left, top) => {
              if (!held.current) return; // a quick tap can end before the answer comes back
              box.current = { left, top, width, height };
              lean.value = withSpring(magnetOffset({ x: pageX, y: pageY }, box.current), MAGNET_SPRING);
            });
          },
          onTouchMove: follow,
          onTouchEnd: release,
          onTouchCancel: release,
        }
      : null;

  return (
    <AnimatedPressable
      ref={ref}
      {...magnet}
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
      <Animated.Text
        style={[
          styles.buttonText,
          tone === "brand" && styles.buttonTextBrand,
          tone === "danger" && { color: colors.destructive },
          labelAnim,
        ]}
      >
        {label}
      </Animated.Text>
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

/** Round 48dp button holding one icon: header actions, close, more. */
export function IconButton({ icon, label, onPress, color = colors.foreground }: { icon: IconName; label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && { backgroundColor: colors.cardPressed }]}
    >
      <Icon name={icon} size={22} color={color} />
    </Pressable>
  );
}

/** Opens the side panel; sits where every main screen's header starts. */
function MenuButton() {
  const panel = usePanel();
  return (
    <IconButton
      icon="menu"
      label="Open menu"
      onPress={() => {
        void Haptics.selectionAsync();
        panel.open();
      }}
    />
  );
}

/** A screen: graphite backdrop, one app-bar row (menu or back, title, actions), content below. */
export function Screen({
  title,
  subtitle,
  right,
  onBack,
  menu,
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
  /** Main screens: the side-panel button before the title. */
  menu?: boolean;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={styles.screen}>
      <LinearGradient colors={[colors.backgroundTop, colors.background]} locations={[0, 0.55]} style={StyleSheet.absoluteFill} />
      <View style={{ flex: 1, paddingTop: insets.top + space.xs, paddingHorizontal: space.lg }}>
        {title !== undefined ? (
          <View style={[styles.titleRow, IN_EXPO_GO && { paddingRight: 64 }]}>
            {onBack ? (
              <IconButton icon="chevron-left" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))} />
            ) : menu ? (
              <MenuButton />
            ) : null}
            <View style={{ flexShrink: 1, flexGrow: 1 }}>
              <Text style={styles.title} accessibilityRole="header" numberOfLines={titleLines}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={[scale.meta, { color: colors.muted }]} numberOfLines={1}>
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

export function EmptyState({ title, hint, icon, children }: { title: string; hint?: string; icon?: IconName; children?: ReactNode }) {
  return (
    <View style={styles.empty}>
      {icon ? <Icon name={icon} size={28} /> : null}
      <Text style={styles.emptyTitle}>{title}</Text>
      {hint ? <Text style={[styles.muted, { textAlign: "center", maxWidth: 300 }]}>{hint}</Text> : null}
      {children ? <View style={{ marginTop: space.md }}>{children}</View> : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: space.sm,
    minHeight: 56,
    marginHorizontal: -space.md,
    gap: space.xs,
  },
  iconButton: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center" },
  card: { ...surfaces.card, borderRadius: radius.md, padding: space.lg, overflow: "hidden" },
  track: { height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" },
  fill: { height: "100%", borderRadius: 2, backgroundColor: colors.brand },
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
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    boxShadow: "none",
  },
  buttonDanger: { borderColor: "rgba(229,72,77,0.5)", backgroundColor: "rgba(229,72,77,0.08)" },
  buttonText: { fontFamily: FONT, color: colors.foreground, fontSize: 16, fontWeight: "600" },
  buttonTextBrand: { color: colors.background },
  chip: {
    minHeight: 44,
    paddingHorizontal: 11,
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
  },
  chipText: { ...scale.label, fontSize: 14, color: colors.muted },
  chipTextOn: { color: colors.foreground },
  dot: { width: 8, height: 8, borderRadius: 4 },
  input: {
    ...surfaces.well,
    minHeight: 50,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    fontFamily: FONT,
    color: colors.foreground,
    fontSize: 16,
  },
  title: { ...scale.title, fontFamily: FONT, color: colors.foreground },
  text: { ...scale.body, fontFamily: FONT, color: colors.foreground },
  muted: { fontFamily: FONT, color: colors.muted, fontSize: 14, lineHeight: 20 },
  error: { fontFamily: FONT, color: colors.error, fontSize: 14, lineHeight: 20 },
  section: { ...scale.label, color: colors.foreground },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.sm, paddingVertical: 64 },
  emptyTitle: { ...scale.heading, color: colors.foreground, textAlign: "center" },
});
