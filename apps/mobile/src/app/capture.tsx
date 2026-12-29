import { useEffect, useRef, useState } from "react";
import { Keyboard, Platform, Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Redirect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../lib/session";
import type { Entity } from "../lib/outbox";
import { motion, radius, space, surfaces } from "../lib/theme";
import { CaptureComposer, CaptureSheen, captureShadow } from "../components/QuickCapture";
import { CreateSheet } from "../components/CreateSheet";

/** If no keyboard shows up (a hardware one is attached), the card comes in without it. */
const KEYBOARD_WAIT_MS = 400;

/** Quick Capture behind the tab bar's +: the card sits on the keyboard, over the screen it was opened from. */
export default function Capture() {
  const { status } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [creating, setCreating] = useState<Entity | null>(null);
  const screen = useRef(0);
  const show = useSharedValue(0);
  const lift = useSharedValue(0);

  // The app draws edge to edge, so Android doesn't resize it for the keyboard: follow it from here.
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const enter = () => {
      if (show.value === 0) show.value = withTiming(1, { duration: motion.slow, easing: motion.ease });
    };
    const raise = (keyboardTop: number) => {
      // Measured against this screen, so it's 0 if the system did resize it
      const covered = Math.max(0, screen.current - keyboardTop);
      lift.value = show.value === 0 ? covered : withTiming(covered, { duration: motion.base, easing: motion.ease });
      enter();
    };
    const up = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (e) => raise(e.endCoordinates.screenY));
    const down = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => {
      lift.value = withTiming(0, { duration: motion.base, easing: motion.ease });
    });
    const wait = setTimeout(() => {
      // Already open from the screen before: there is no event for it
      const open = Keyboard.metrics();
      if (open) raise(open.screenY);
      else enter();
    }, KEYBOARD_WAIT_MS);
    return () => {
      up.remove();
      down.remove();
      clearTimeout(wait);
    };
  }, [show, lift]);

  // The strip kept free for the navigation bar goes behind the keyboard
  const card = useAnimatedStyle(() => ({
    opacity: show.value,
    transform: [{ translateY: (1 - show.value) * 56 - Math.max(0, lift.value - insets.bottom) }],
  }));
  const backdrop = useAnimatedStyle(() => ({ opacity: show.value }));

  function hide(then: () => void) {
    Keyboard.dismiss();
    show.value = withTiming(0, { duration: motion.base, easing: motion.ease });
    setTimeout(then, motion.base);
  }
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/home"));
  const close = () => hide(leave);

  if (status === "signedOut") return <Redirect href="/login" />;
  return (
    <View style={s.screen} onLayout={(e) => (screen.current = e.nativeEvent.layout.height)}>
      <Animated.View style={[StyleSheet.absoluteFill, s.backdrop, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Close quick capture" />
      </Animated.View>
      <Animated.View style={[s.card, { paddingBottom: insets.bottom }, card]}>
        <CaptureSheen />
        <CaptureComposer
          ready
          onSaved={close}
          onCreate={(entity) => hide(() => setCreating(entity))}
          onOpenInbox={() => hide(() => router.dismissTo("/inbox"))}
        />
      </Animated.View>
      <CreateSheet
        entity={creating}
        onClose={() => {
          setCreating(null);
          setTimeout(leave, motion.slow);
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, justifyContent: "flex-end" },
  backdrop: { backgroundColor: "rgba(0,0,0,0.6)" },
  card: {
    ...surfaces.overlay,
    ...captureShadow,
    borderBottomWidth: 0,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    marginHorizontal: -1,
    paddingTop: space.xs,
    overflow: "hidden",
  },
});
