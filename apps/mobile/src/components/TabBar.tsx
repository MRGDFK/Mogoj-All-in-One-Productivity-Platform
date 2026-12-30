import { useEffect, type ComponentProps } from "react";
import { Keyboard, Platform, Pressable, StyleSheet, View } from "react-native";
import type { Tabs } from "expo-router";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useInboxRows, useOutbox } from "../lib/outboxContext";
import { colors, motion, radius, surfaces, type } from "../lib/theme";
import { useRouter } from "expo-router";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

const TABS: Record<string, { label: string; icon: IconName }> = {
  home: { label: "HQ", icon: "layout-dashboard" },
  inbox: { label: "Inbox", icon: "inbox" },
  tasks: { label: "Tasks", icon: "list-todo" },
  projects: { label: "Projects", icon: "folder-kanban" },
};

function TabButton({ name, focused, badge, onPress }: { name: string; focused: boolean; badge: number; onPress: () => void }) {
  const tab = TABS[name]!;
  const on = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    on.value = withTiming(focused ? 1 : 0, { duration: motion.base, easing: motion.ease });
  }, [focused, on]);
  const fill = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scale: 0.85 + on.value * 0.15 }] }));
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={badge ? `${tab.label}, ${badge} item${badge === 1 ? "" : "s"}` : tab.label}
      style={styles.tab}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.tabFill, fill]} />
      <View>
        <Icon name={tab.icon} size={21} color={focused ? colors.foreground : colors.muted} />
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.label, focused && { color: colors.foreground }]}>{tab.label}</Text>
    </Pressable>
  );
}

function PlusButton() {
  const router = useRouter();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: -12 }, { scale: scale.value }] }));
  return (
    <View style={styles.plusSlot}>
      <Animated.View style={[styles.plus, anim]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quick capture"
          onPressIn={() => (scale.value = withSpring(0.92, { damping: 16, stiffness: 320 }))}
          onPressOut={() => (scale.value = withSpring(1, { damping: 12, stiffness: 240 }))}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push("/capture");
          }}
          style={styles.plusHit}
        >
          <Icon name="plus" size={28} color={colors.background} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

/** The floating bottom bar: HQ · Inbox · (+) · Tasks · Projects. Everything else is in the side panel. Slides away while typing. */
export function TabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { rows } = useInboxRows();
  const hidden = useSharedValue(0);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => {
      hidden.value = withTiming(1, { duration: motion.base, easing: motion.ease });
    });
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => {
      hidden.value = withTiming(0, { duration: motion.base, easing: motion.ease });
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [hidden]);

  const barStyle = useAnimatedStyle(() => ({ transform: [{ translateY: hidden.value * 140 }] }));
  // Like the web sidebar: how many items still wait in the Inbox (not how many are syncing).
  const badges: Record<string, number> = { inbox: rows.length };

  const buttons = state.routes.map((route, index) => !TABS[route.name] ? null : (
    <TabButton
      key={route.key}
      name={route.name}
      focused={state.index === index}
      badge={badges[route.name] ?? 0}
      onPress={() => {
        // Same as expo-router's own tab bar (react-navigation/bottom-tabs/views/BottomTabBar.js).
        const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
        if (state.index !== index && !event.defaultPrevented) {
          void Haptics.selectionAsync();
          navigateToTab(route.key);
        }
      }}
    />
  ));

  const shown = buttons.filter(Boolean);

  return (
    <Animated.View style={[styles.bar, { bottom: insets.bottom + 12 }, barStyle]}>
      {shown.slice(0, 2)}
      <PlusButton />
      {shown.slice(2)}
    </Animated.View>
  );
}

export function OfflineMarker() {
  const { online } = useOutbox();
  if (online) return null;
  return (
    <View
      accessible
      accessibilityLabel="Offline. Changes will sync when you're back online"
      style={styles.offline}
    >
      <Icon name="cloud-off" size={15} color={colors.muted} />
      <Text style={[type.meta, { color: colors.muted }]}>Offline</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    ...surfaces.frost,
    position: "absolute",
    left: 12,
    right: 12,
    height: 66,
    borderRadius: radius.pill,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
  },
  tab: { flex: 1, height: 54, alignItems: "center", justifyContent: "center", gap: 2, borderRadius: radius.pill },
  tabFill: { backgroundColor: "rgba(255,255,255,0.1)", borderRadius: radius.pill },
  label: { ...type.micro, color: colors.muted },
  badge: {
    position: "absolute",
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: colors.background, fontSize: 11, fontWeight: "700" },
  plusSlot: { flex: 1, alignItems: "center" },
  plus: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primary,
    boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
  },
  plusHit: { flex: 1, alignItems: "center", justifyContent: "center" },
  offline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: colors.border,
  },
});
