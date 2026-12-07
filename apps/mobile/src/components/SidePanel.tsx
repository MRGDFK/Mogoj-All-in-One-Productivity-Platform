import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { BackHandler, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePathname, useRouter, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { groupAreasBySection, type Area } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { useInboxRows } from "../lib/outboxContext";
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

/** The web sidebar as a left drawer, opened by the More tab. */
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
  const { rows } = useInboxRows();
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
          <Pressable accessibilityRole="button" accessibilityLabel="Search" onPress={() => go("/search")} hitSlop={8} style={({ pressed }) => [s.icon, pressed && s.pressed]}>
            <Ionicons name="search" size={19} color={colors.muted} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={onClose} hitSlop={8} style={({ pressed }) => [s.icon, pressed && s.pressed]}>
            <Ionicons name="close" size={20} color={colors.muted} />
          </Pressable>
        </View>

        <Pressable accessibilityRole="button" onPress={() => go("/capture")} style={({ pressed }) => [s.newButton, pressed && s.pressed]}>
          <Ionicons name="add" size={18} color={colors.foreground} />
          <Text style={s.newText}>New</Text>
        </Pressable>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 2, paddingBottom: space.md }} showsVerticalScrollIndicator={false}>
          {PANEL_ITEMS.map((item) => (
            <Row
              key={item.key}
              icon={item.icon}
              label={item.label}
              badge={item.key === "inbox" ? rows.length : 0}
              active={active === item.key}
              onPress={() => go(item.href)}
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
                        <Ionicons name={shut ? "chevron-forward" : "chevron-down"} size={13} color={colors.muted} />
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
          <Row icon="settings-outline" label="Settings" active={active === "settings"} onPress={() => go("/settings")} />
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
  badge = 0,
  active,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  badge?: number;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={badge ? `${label}, ${badge}` : label}
      onPress={onPress}
      style={({ pressed }) => [s.row, active && s.rowOn, pressed && s.pressed]}
    >
      <Ionicons name={icon} size={19} color={active ? colors.foreground : colors.muted} />
      <Text style={[s.rowText, active && { color: colors.foreground }]}>{label}</Text>
      {badge ? <Text style={s.badge}>{badge}</Text> : null}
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
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  newButton: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(255,255,255,0.04)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
  },
  newText: { color: colors.foreground, fontSize: 15, fontWeight: "600" },
  section: { color: colors.muted, fontSize: 12, fontWeight: "600", marginTop: space.lg, marginBottom: space.xs, paddingHorizontal: space.md },
  groupRow: { minHeight: 32, flexDirection: "row", alignItems: "center", gap: space.xs, paddingHorizontal: space.md, borderRadius: radius.sm },
  groupText: { flex: 1, color: colors.muted, fontSize: 13, fontWeight: "500" },
  row: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.md, borderRadius: radius.sm },
  rowOn: { backgroundColor: "rgba(255,255,255,0.07)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)" },
  pressed: { backgroundColor: colors.cardPressed },
  rowText: { flex: 1, color: colors.muted, fontSize: 15, fontWeight: "500" },
  badge: { color: colors.muted, fontSize: 13, fontVariant: ["tabular-nums"] },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline, paddingTop: space.sm, gap: 2 },
  who: { color: colors.muted, fontSize: 12, paddingHorizontal: space.md, paddingTop: space.xs },
});
