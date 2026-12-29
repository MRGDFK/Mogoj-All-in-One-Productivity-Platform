import { useEffect, useRef, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, PanResponder, Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, motion, radius, space, surfaces, type } from "../lib/theme";
import { Text } from "./Text";

const OFF = 900;

/** Bottom sheet: springs up, fades the page behind, and can be dragged down to close. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const y = useSharedValue(OFF);
  const fade = useSharedValue(0);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      fade.value = withTiming(1, { duration: motion.base, easing: motion.ease });
      y.value = withSpring(0, { damping: 26, stiffness: 260, mass: 0.9 });
    } else {
      fade.value = withTiming(0, { duration: motion.base, easing: motion.ease });
      y.value = withTiming(OFF, { duration: motion.slow, easing: motion.ease }, (done) => {
        if (done) scheduleOnRN(setMounted, false);
      });
    }
  }, [visible, fade, y]);

  const drag = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
      onPanResponderMove: (_, g) => {
        y.value = Math.max(0, g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 1.2) close.current();
        else y.value = withSpring(0, { damping: 24, stiffness: 300 });
      },
    }),
  ).current;

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      {/* Edge-to-edge Android no longer resizes for the keyboard, so pad on both platforms */}
      <KeyboardAvoidingView behavior="padding" style={styles.anchor} pointerEvents="box-none">
        <Animated.View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }, sheetStyle]}>
          <View {...drag.panHandlers} style={styles.grab} accessibilityLabel="Drag down to close">
            <View style={styles.handle} />
          </View>
          {title ? (
            <Text style={[type.heading, styles.title]} accessibilityRole="header" numberOfLines={3}>
              {title}
            </Text>
          ) : null}
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: "rgba(0,0,0,0.55)" },
  anchor: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    ...surfaces.overlay,
    borderBottomWidth: 0,
    borderTopLeftRadius: radius.lg + 4,
    borderTopRightRadius: radius.lg + 4,
    paddingHorizontal: space.lg,
    gap: space.sm,
    overflow: "hidden",
    maxHeight: "92%",
  },
  grab: { alignItems: "center", paddingTop: space.sm, paddingBottom: space.md, marginHorizontal: -space.lg },
  title: { color: colors.foreground, marginBottom: space.xs },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border },
});
