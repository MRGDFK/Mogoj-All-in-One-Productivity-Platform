import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { BackHandler, Modal, PanResponder, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Text } from "./Text";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePathname, useRouter, type Href } from "expo-router";
import { Icon, type IconName } from "./Icon";
import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { groupAreasBySection, type Area } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { withOfflineCache } from "../lib/cache";
import { PANEL_ITEMS, activePanelKey } from "../lib/nav";
import { colors, motion, radius, space, surfaces } from "../lib/theme";
import { MogojMark } from "./MogojMark";
import { EntityIcon } from "./EntityIcon";

const PanelContext = createContext<{ open(): void } | null>(null);

export function usePanel() {
  const ctx = useContext(PanelContext);
  if (!ctx) throw new Error("usePanel must be used inside SidePanelProvider");
  return ctx;
}

/** The web sidebar as a left drawer, opened by the menu button on every main screen. */
export function SidePanelProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const value = useMemo(() => ({ open: () => setVisible(true) }), []);
  return (
    <PanelContext.Provider value={value}>
      {children}
      <SidePanel visible={visible} onClose={() => setVisible(false)} />
    </PanelContext.Provider>
  );
}

function SidePanel({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width: screen } = useWindowDimensions();
  const width = Math.min(320, screen * 0.84);
  const router = useRouter();
  const pathname = usePathname();
  const active = activePanelKey(pathname);
  const { api, status, user } = useSession();
  // Collapsed area sections (Life, Work…), as the web sidebar's chevrons
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const areas = useQuery({
    queryKey: ["areas", "active"],
    enabled: status === "signedIn" && visible,
    queryFn: () => withOfflineCache("mogoj.areas", () => api.request<Area[]>("GET", "/areas?status=active")),
  });

  const [mounted, setMounted] = useState(visible);
  const show = useSharedValue(0);
  useEffect(() => {
    if (visible) {
      setMounted(true);
      show.value = withTiming(1, { duration: motion.base + 60, easing: motion.ease });
    } else {
      // Exit a little faster than the entrance
      show.value = withTiming(0, { duration: motion.base, easing: motion.ease }, (done) => {
        if (done) scheduleOnRN(setMounted, false);
      });
    }
  }, [visible, show]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => (onClose(), true));
    return () => sub.remove();
  }, [visible, onClose]);

  // Swipe left to close: the panel follows the finger, then settles open or shut
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dx < -10 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderMove: (_, g) => {
          show.value = Math.max(0, Math.min(1, 1 + g.dx / width));
        },
        onPanResponderRelease: (_, g) => {
          if (g.dx < -width / 3 || g.vx < -0.5) onClose();
          else show.value = withTiming(1, { duration: motion.fast, easing: motion.ease });
        },
      }),
    [show, width, onClose],
  );

  const backdrop = useAnimatedStyle(() => ({ opacity: show.value }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateX: (show.value - 1) * width }] }));

  function go(href: Href) {
    void Haptics.selectionAsync();
    onClose();
    router.navigate(href);
  }

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, s.backdrop, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close menu" />
      </Animated.View>
      <Animated.View
        {...pan.panHandlers}
        accessibilityViewIsModal
        style={[s.panel, { width, paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.md }, panel]}
      >
        <View style={s.brandRow}>
          <MogojMark size={22} />
          <Text style={s.brand}>Mogoj</Text>
          <View style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={onClose} hitSlop={8} style={({ pressed }) => [s.icon, pressed && s.pressed]}>
            <Icon name="x" size={20} color={colors.muted} />
          </Pressable>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 2, paddingBottom: space.md }} showsVerticalScrollIndicator={false}>
          <Row icon="search" label="Search" active={pathname === "/search"} onPress={() => go("/search")} />
          {PANEL_ITEMS.map((item) => (
            <Row
              key={item.key}
              icon={item.icon}
              label={item.label}
              active={active === item.key}
              onPress={() => go(item.href as Href)}
            />
          ))}

          {areas.data?.length ? (
            <>
              <Text style={s.section}>Areas</Text>
              {groupAreasBySection(areas.data).map((group) => {
                const key = group.key ?? "__other";
                const shut = group.label !== null && !!collapsed[key];
                return (
                  <View key={key} style={{ gap: 2 }}>
                    {group.label ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ expanded: !shut }}
                        accessibilityLabel={`${group.label} section`}
                        onPress={() => setCollapsed((c) => ({ ...c, [key]: !shut }))}
                        hitSlop={4}
                        style={({ pressed }) => [s.groupRow, pressed && s.pressed]}
                      >
                        <Icon name={shut ? "chevron-right" : "chevron-down"} size={13} color={colors.muted} />
                        <Text style={s.groupText} numberOfLines={1}>
                          {group.label}
                        </Text>
                      </Pressable>
                    ) : null}
                    {!shut &&
                      group.areas.map((a) => (
                        <Pressable
                          key={a.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: pathname === `/areas/${a.id}` }}
                          onPress={() => go(`/areas/${a.id}`)}
                          style={({ pressed }) => [s.row, pathname === `/areas/${a.id}` && s.rowOn, pressed && s.pressed]}
                        >
                          <EntityIcon icon={a.icon} color={a.color} size={18} />
                          <Text style={s.rowText} numberOfLines={1}>
                            {a.name}
                          </Text>
                        </Pressable>
                      ))}
                  </View>
                );
              })}
            </>
          ) : null}
        </ScrollView>

        <View style={s.footer}>
          <Row icon="settings" label="Settings" active={active === "settings"} onPress={() => go("/settings")} />
          {user?.email ? (
            <Text style={s.who} numberOfLines={1}>
              {user.name ?? user.email}
            </Text>
          ) : null}
        </View>
      </Animated.View>
    </Modal>
  );
}

function Row({
  icon,
  label,
  active,
  onPress,
}: {
  icon: IconName;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [s.row, active && s.rowOn, pressed && s.pressed]}
    >
      <Icon name={icon} size={19} color={active ? colors.foreground : colors.muted} />
      <Text style={[s.rowText, active && { color: colors.foreground }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  backdrop: { backgroundColor: "rgba(0,0,0,0.55)" },
  panel: {
    ...surfaces.overlay,
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    borderTopRightRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
    borderLeftWidth: 0,
    paddingHorizontal: space.md,
    gap: space.md,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.sm, minHeight: 44 },
  brand: { color: colors.foreground, fontSize: 18, fontWeight: "700", letterSpacing: -0.3 },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  section: { color: colors.muted, fontSize: 13, fontWeight: "500", marginTop: space.lg, marginBottom: space.xs, paddingHorizontal: space.md },
  groupRow: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: space.xs, paddingHorizontal: space.md, borderRadius: radius.sm },
  groupText: { flex: 1, color: colors.muted, fontSize: 13, fontWeight: "500" },
  row: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.md, borderRadius: radius.sm },
  rowOn: { backgroundColor: "rgba(255,255,255,0.07)" },
  pressed: { backgroundColor: colors.cardPressed },
  rowText: { flex: 1, color: colors.muted, fontSize: 15, fontWeight: "500" },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline, paddingTop: space.sm, gap: 2 },
  who: { color: colors.muted, fontSize: 12, paddingHorizontal: space.md, paddingTop: space.xs },
});
