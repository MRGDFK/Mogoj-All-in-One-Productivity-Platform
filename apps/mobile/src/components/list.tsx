import { useEffect, type ReactNode } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { colors, radius, space, TOUCH, type } from "../lib/theme";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

/** Where a row sits in its panel: rows draw their own share of the panel, so long lists can stay virtualized. */
export interface RowPlace {
  first: boolean;
  last: boolean;
}
export const placeOf = (index: number, count: number): RowPlace => ({ first: index === 0, last: index === count - 1 });

const corners = ({ first, last }: RowPlace): ViewStyle => ({
  borderTopLeftRadius: first ? radius.md : 0,
  borderTopRightRadius: first ? radius.md : 0,
  borderBottomLeftRadius: last ? radius.md : 0,
  borderBottomRightRadius: last ? radius.md : 0,
});

/** One panel shared by rows: hairlines between them, one edge around them all. */
export function PanelRow({ place, children, style }: { place: RowPlace; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.row, corners(place), place.first && s.rowFirst, place.last && s.rowLast, style]}>
      {children}
      {place.last ? null : <View pointerEvents="none" style={s.hairline} />}
    </View>
  );
}

/** A tappable row inside a panel: icon, label, value, and a chevron when it opens something. */
export function OptionRow({
  icon,
  label,
  value,
  hint,
  valueColor,
  tone,
  place,
  chevron = true,
  selected,
  disabled,
  onPress,
}: {
  icon?: IconName | ReactNode;
  label: string;
  value?: ReactNode;
  hint?: string;
  valueColor?: string;
  tone?: "danger";
  place: RowPlace;
  chevron?: boolean;
  /** A choice in a list: shows a check when true. */
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const color = tone === "danger" ? colors.error : colors.foreground;
  return (
    <PanelRow place={place}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected, disabled }}
        accessibilityLabel={[label, typeof value === "string" ? value : null, hint].filter(Boolean).join(", ")}
        disabled={disabled}
        onPress={() => {
          void Haptics.selectionAsync();
          onPress();
        }}
        style={({ pressed }) => [s.option, corners(place), pressed && s.pressed, disabled && { opacity: 0.5 }]}
      >
        {typeof icon === "string" ? <Icon name={icon as IconName} size={19} color={tone === "danger" ? colors.error : colors.muted} /> : icon}
        <View style={{ flexShrink: 1, flexGrow: value === undefined ? 1 : 0 }}>
          <Text style={[type.label, { color }]} numberOfLines={2}>
            {label}
          </Text>
          {hint ? <Text style={[type.meta, { color: colors.muted }]}>{hint}</Text> : null}
        </View>
        {value === undefined ? null : typeof value === "string" ? (
          <Text style={[type.label, s.value, { color: valueColor ?? colors.muted }]} numberOfLines={1}>
            {value}
          </Text>
        ) : (
          <View style={s.valueSlot}>{value}</View>
        )}
        {selected ? <Icon name="check" size={18} color={colors.brand} /> : chevron && selected === undefined ? <Icon name="chevron-right" size={16} /> : null}
      </Pressable>
    </PanelRow>
  );
}

/** Heading over a panel, with its count and at most one action. */
export function SectionHeader({
  title,
  count,
  tone,
  action,
  onAction,
  actionIcon,
  expanded,
  onToggle,
}: {
  title: string;
  count?: number;
  tone?: "overdue";
  action?: string;
  actionIcon?: IconName;
  onAction?: () => void;
  expanded?: boolean;
  /** Makes the heading itself fold its section. */
  onToggle?: () => void;
}) {
  const heading = (
    <>
      <Text style={[type.label, { fontWeight: "600", color: tone === "overdue" ? colors.error : colors.foreground }]}>{title}</Text>
      {count ? <Text style={[type.label, s.count]}>{count}</Text> : null}
    </>
  );
  return (
    <View style={s.header}>
      {onToggle ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={`${title}${count ? `, ${count}` : ""}`}
          onPress={onToggle}
          style={s.headerTitle}
        >
          {heading}
          <Icon name={expanded ? "chevron-up" : "chevron-down"} size={16} />
        </Pressable>
      ) : (
        <View accessible accessibilityRole="header" style={s.headerTitle}>
          {heading}
        </View>
      )}
      {action && onAction ? <TextButton label={action} icon={actionIcon} onPress={onAction} /> : null}
    </View>
  );
}

/** Quiet action beside a heading. */
export function TextButton({ label, icon, onPress, start }: { label: string; icon?: IconName; onPress: () => void; /** Lines up with text on its left edge instead of its right. */ start?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [s.textButton, start ? { marginLeft: -space.md } : { marginRight: -space.md }, pressed && s.pressed]}
    >
      {icon ? <Icon name={icon} size={16} color={colors.foreground} /> : null}
      <Text style={[type.label, { color: colors.foreground, fontSize: 14 }]}>{label}</Text>
    </Pressable>
  );
}

/** The shape of a list while it loads, so nothing jumps when it arrives. */
export function SkeletonRows({ count = 4 }: { count?: number }) {
  const t = useSharedValue(1);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!reduced) t.value = withRepeat(withTiming(0.45, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true);
    return () => cancelAnimation(t);
  }, [reduced, t]);
  const fade = useAnimatedStyle(() => ({ opacity: t.value }));
  return (
    <View accessible accessibilityLabel="Loading">
      {Array.from({ length: count }, (_, i) => (
        <PanelRow key={i} place={placeOf(i, count)}>
          <Animated.View style={[s.option, { minHeight: 64 }, fade]}>
            <View style={[s.bone, { width: 22, height: 22, borderRadius: 11 }]} />
            <View style={{ gap: 8, flex: 1 }}>
              <View style={[s.bone, { width: `${70 - ((i * 17) % 35)}%`, height: 13 }]} />
              <View style={[s.bone, { width: `${35 - ((i * 7) % 15)}%`, height: 10 }]} />
            </View>
          </Animated.View>
        </PanelRow>
      ))}
    </View>
  );
}

/** A project's progress as a small ring; full means every task is done. */
export function ProgressRing({ value, size = 22 }: { value: number; size?: number }) {
  const r = size / 2 - 1.5;
  const length = 2 * Math.PI * r;
  const done = value >= 1;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} importantForAccessibility="no">
      <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.14)" strokeWidth={3} fill="none" />
      {value > 0 ? (
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={done ? colors.prio.low : colors.brand}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={`${length * Math.min(1, value)} ${length}`}
          fill="none"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      ) : null}
    </Svg>
  );
}

const s = StyleSheet.create({
  row: { backgroundColor: colors.card, borderColor: colors.hairline, borderLeftWidth: 1, borderRightWidth: 1 },
  rowFirst: { borderTopWidth: 1 },
  rowLast: { borderBottomWidth: 1 },
  hairline: { position: "absolute", left: space.lg, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  option: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  value: { flex: 1, textAlign: "right" },
  valueSlot: { flex: 1, flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 6 },
  pressed: { backgroundColor: colors.cardPressed },
  header: { minHeight: TOUCH, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  headerTitle: { flexShrink: 1, minHeight: TOUCH, flexDirection: "row", alignItems: "center", gap: space.sm },
  count: { color: colors.muted, fontVariant: ["tabular-nums"] },
  textButton: { minHeight: TOUCH, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: space.md, borderRadius: radius.pill },
  bone: { borderRadius: 6, backgroundColor: "rgba(255,255,255,0.09)" },
});
