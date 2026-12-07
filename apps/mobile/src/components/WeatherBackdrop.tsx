import { useEffect, type ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Defs, Ellipse, Line, RadialGradient, Rect, Stop } from "react-native-svg";
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { cloudPlan, dayPhase, vibe, type Accent, type CloudPlan, type DayPhase, type WeatherScene } from "../lib/weather";
import type { CurrentWeather } from "../lib/useWeather";

// The art mirrors apps/web/components/my-day/WeatherBackdrop.tsx: a diagonal sky tint by time of day,
// and a weather scene kept to the top-right so the greeting stays clear.

type Rgba = [number, number, number, number];
const rgba = ([r, g, b, a]: Rgba, scale = 1) => `rgba(${r},${g},${b},${Math.round(a * scale * 1000) / 1000})`;

const SKY: Record<DayPhase, { clear: [Rgba, Rgba]; grey: [Rgba, Rgba] }> = {
  dawn: { clear: [[255, 170, 120, 0.3], [190, 120, 200, 0.12]], grey: [[190, 160, 160, 0.24], [140, 130, 160, 0.1]] },
  day: { clear: [[110, 175, 255, 0.4], [124, 156, 255, 0.16]], grey: [[140, 155, 180, 0.26], [120, 130, 150, 0.1]] },
  dusk: { clear: [[255, 140, 90, 0.28], [150, 90, 170, 0.14]], grey: [[170, 130, 130, 0.22], [120, 100, 140, 0.1]] },
  night: { clear: [[70, 90, 190, 0.32], [40, 40, 120, 0.14]], grey: [[80, 90, 120, 0.28], [50, 55, 80, 0.12]] },
};
const GREY: WeatherScene[] = ["cloudy", "fog", "drizzle", "rain", "storm", "snow"];

/** 0 → 1 on a loop (back and forth when `reverse`); holds still for reduced motion. */
function useLoop(ms: number, delay = 0, reverse = false): SharedValue<number> {
  const reduce = useReducedMotion();
  const v = useSharedValue(reduce ? 0.5 : 0);
  useEffect(() => {
    if (reduce) {
      v.value = 0.5;
      return;
    }
    v.value = 0;
    v.value = withDelay(delay, withRepeat(withTiming(1, { duration: ms, easing: reverse ? Easing.inOut(Easing.sin) : Easing.linear }), -1, reverse));
    return () => cancelAnimation(v);
  }, [ms, delay, reverse, reduce, v]);
  return v;
}

/** Slides sideways and back, slowly: the wind. */
function Drift({ secs, delay = 0, by = 22, style, children }: { secs: number; delay?: number; by?: number; style?: ViewStyle; children: ReactNode }) {
  const v = useLoop(secs * 1000, delay * 1000, true);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(v.value, [0, 1], [0, -by]) }] }));
  return <Animated.View style={[{ position: "absolute" }, style, anim]}>{children}</Animated.View>;
}

/** Falls from where it sits, fading in and out: leaves, petals, snow, rain. */
function Fall({ secs, delay = 0, dx, dy, spin = 0, style, children }: { secs: number; delay?: number; dx: number; dy: number; spin?: number; style?: ViewStyle; children?: ReactNode }) {
  const v = useLoop(secs * 1000, delay * 1000);
  const anim = useAnimatedStyle(() => ({
    opacity: interpolate(v.value, [0, 0.12, 0.85, 1], [0, 1, 0.75, 0]),
    transform: [{ translateX: v.value * dx }, { translateY: v.value * dy }, { rotate: `${v.value * spin}deg` }],
  }));
  return <Animated.View style={[{ position: "absolute" }, style, anim]}>{children}</Animated.View>;
}

function Pulse({ secs, from = 0.6, style, children }: { secs: number; from?: number; style?: ViewStyle; children: ReactNode }) {
  const v = useLoop(secs * 1000, 0, true);
  const anim = useAnimatedStyle(() => ({ opacity: interpolate(v.value, [0, 1], [from, 1]) }));
  return <Animated.View style={[{ position: "absolute" }, style, anim]}>{children}</Animated.View>;
}

/** A soft glow: a disc that fades to nothing at its edge. */
function Glow({ w, h, color, alpha, id }: { w: number; h: number; color: [number, number, number]; alpha: number; id: string }) {
  return (
    <Svg width={w} height={h}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={`rgb(${color.join(",")})`} stopOpacity={alpha} />
          <Stop offset="0.6" stopColor={`rgb(${color.join(",")})`} stopOpacity={alpha * 0.45} />
          <Stop offset="1" stopColor={`rgb(${color.join(",")})`} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

const SUN_TONE = {
  soft: { rays: 0.14, core: [[255, 232, 180, 0.46], [255, 205, 130, 0.2]] },
  bright: { rays: 0.18, core: [[255, 226, 150, 0.55], [255, 196, 100, 0.26]] },
  hot: { rays: 0.24, core: [[255, 196, 120, 0.66], [255, 160, 80, 0.34]] },
} as const;
const SUN = 220;

function Sun({ tone }: { tone: keyof typeof SUN_TONE }) {
  const t = SUN_TONE[tone];
  const spin = useLoop(90_000);
  const anim = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  return (
    <View style={{ position: "absolute", right: -70, top: -90, width: SUN, height: SUN }} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, anim]}>
        <Svg width={SUN} height={SUN} viewBox="-110 -110 220 220">
          {Array.from({ length: 20 }, (_, i) => (
            <Line key={i} x1="0" y1="-40" x2="0" y2="-105" stroke={`rgba(255,210,120,${t.rays})`} strokeWidth={9} transform={`rotate(${i * 18})`} />
          ))}
        </Svg>
      </Animated.View>
      <Pulse secs={7} from={0.75} style={StyleSheet.absoluteFill}>
        <Svg width={SUN} height={SUN}>
          <Defs>
            <RadialGradient id="sun" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={`rgb(${t.core[0].slice(0, 3).join(",")})`} stopOpacity={t.core[0][3]} />
              <Stop offset="0.24" stopColor={`rgb(${t.core[1].slice(0, 3).join(",")})`} stopOpacity={t.core[1][3]} />
              <Stop offset="0.64" stopColor="rgb(255,196,100)" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={SUN} height={SUN} fill="url(#sun)" />
        </Svg>
      </Pulse>
    </View>
  );
}

const STARS = [
  [12, 14], [22, 30], [30, 10], [8, 40], [40, 22], [18, 52], [48, 8], [36, 44], [56, 30], [26, 64],
] as const;

function Moon() {
  return (
    <>
      <View
        style={{
          position: "absolute",
          right: "27%",
          top: "12%",
          width: 40,
          height: 40,
          borderRadius: 20,
          boxShadow: "inset -12px -5px 0 0 rgba(232,236,248,0.85), 0 0 18px rgba(200,210,255,0.35)",
        }}
      />
      {STARS.map(([right, top], i) => (
        <Pulse key={i} secs={3 + (i % 4)} from={0.25} style={{ right: `${right}%`, top: `${top}%`, width: 3, height: 3, borderRadius: 1.5, backgroundColor: "#fff" }}>
          <View />
        </Pulse>
      ))}
    </>
  );
}

// Where the puffs sit (right %, top %, width px), in the order they appear as cover grows
const PUFF_SPOTS = [
  [12, 2, 112],
  [32, -8, 92],
  [-2, 26, 84],
  [46, 14, 76],
  [58, -12, 68],
] as const;
const STREAK_SPOTS = [
  [6, 24, 160, -4],
  [30, 38, 120, -2],
] as const;

type CloudTone = "light" | "grey" | "dark";
const CLOUD_FILL: Record<CloudTone, [number, number, number]> = { light: [238, 243, 255], grey: [170, 178, 200], dark: [60, 66, 88] };

function Puff({ w, fill, alpha, id }: { w: number; fill: [number, number, number]; alpha: number; id: string }) {
  const h = w * 0.6;
  const c = `rgb(${fill.join(",")})`;
  return (
    <Svg width={w} height={h} viewBox="0 0 100 60">
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={c} stopOpacity={alpha} />
          <Stop offset="0.65" stopColor={c} stopOpacity={alpha * 0.8} />
          <Stop offset="1" stopColor={c} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx="30" cy="38" r="19" fill={`url(#${id})`} />
      <Circle cx="52" cy="28" r="25" fill={`url(#${id})`} />
      <Circle cx="74" cy="40" r="17" fill={`url(#${id})`} />
      <Ellipse cx="52" cy="44" rx="30" ry="12" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Puffs and thin high streaks, counted and drifted by cloudPlan (real cloud cover and wind). */
function Clouds({ plan, tone = "light", night = false }: { plan: CloudPlan; tone?: CloudTone; night?: boolean }) {
  const fill = night && tone === "light" ? ([190, 202, 240] as [number, number, number]) : CLOUD_FILL[tone];
  const alpha = tone === "dark" ? Math.max(plan.opacity, 0.5) : plan.opacity;
  return (
    <>
      {PUFF_SPOTS.slice(0, plan.puffs).map(([right, top, w], i) => (
        <Drift key={i} secs={plan.drift + i * 7} delay={i * 2} style={{ right: `${right}%`, top: `${top}%` }}>
          <Puff w={w} fill={fill} alpha={alpha} id={`puff${i}`} />
        </Drift>
      ))}
      {STREAK_SPOTS.slice(0, plan.streaks).map(([right, top, w, rot], i) => (
        <Drift key={`s${i}`} secs={plan.drift * 1.6 + i * 9} delay={i * 3} style={{ right: `${right}%`, top: `${top}%`, transform: [{ rotate: `${rot}deg` }] }}>
          <Glow w={w} h={16} color={fill} alpha={night ? 0.3 : 0.34} id={`streak${i}`} />
        </Drift>
      ))}
    </>
  );
}

/** A milky low band on calm days; stronger in the cool, hazy seasons. */
function Haze({ amount, night }: { amount: number; night: boolean }) {
  return (
    <View style={{ position: "absolute", right: -50, top: "36%" }}>
      <Glow w={300} h={90} color={night ? [150, 170, 230] : [255, 240, 215]} alpha={(night ? 0.34 : 0.55) * amount} id="haze" />
    </View>
  );
}

const LEAVES = [
  [6, 4, 17, 0],
  [14, 10, 21, 5],
  [22, 2, 19, 9],
  [32, 8, 24, 13],
  [42, 5, 20, 3],
] as const;

/** The season's one accent, kept light: mist, heat shimmer, or a few leaves or petals drifting down. */
function SeasonAccent({ kind, night }: { kind: Exclude<Accent, "heavy" | null>; night: boolean }) {
  if (kind === "mist") {
    return (
      <>
        {[24, 46].map((top, i) => (
          <Drift key={top} secs={40 + i * 14} delay={i * 4} style={{ right: "-12%", top: `${top}%` }}>
            <Glow w={230} h={40} color={night ? [170, 185, 235] : [255, 245, 225]} alpha={night ? 0.14 : 0.2} id={`mist${i}`} />
          </Drift>
        ))}
      </>
    );
  }
  if (kind === "shimmer") {
    return (
      <Pulse secs={6} from={0.5} style={{ right: -30, top: "14%" }}>
        <Glow w={240} h={130} color={[255, 170, 90]} alpha={0.2} id="shimmer" />
      </Pulse>
    );
  }
  const leaf = kind === "leaves";
  return (
    <>
      {LEAVES.map(([right, top, secs, delay], i) => (
        <Fall
          key={i}
          secs={secs}
          delay={delay}
          dx={-60}
          dy={120}
          spin={240}
          style={{
            right: `${right}%`,
            top: `${top}%`,
            width: leaf ? 10 : 7,
            height: leaf ? 6 : 4,
            borderTopLeftRadius: leaf ? 7 : 4,
            borderBottomRightRadius: leaf ? 7 : 4,
            borderRadius: leaf ? 0 : 4,
            backgroundColor: leaf ? (i % 2 ? "rgb(214,150,70)" : "rgb(190,110,60)") : night ? "rgb(230,210,235)" : "rgb(255,205,220)",
          }}
        />
      ))}
    </>
  );
}

const DROPS = Array.from({ length: 16 }, (_, i) => ({ right: 4 + ((i * 37) % 56), top: -4 + ((i * 23) % 40), delay: (i % 5) * 0.2 }));

function Rain({ light = false }: { light?: boolean }) {
  return (
    <>
      {DROPS.slice(0, light ? 10 : 16).map((d, i) => (
        <Fall
          key={i}
          secs={light ? 1.1 : 0.7}
          delay={d.delay}
          dx={-14}
          dy={120}
          style={{ right: `${d.right}%`, top: `${d.top}%`, width: 1.4, height: 14, borderRadius: 1, backgroundColor: `rgba(190,210,255,${light ? 0.4 : 0.55})`, transform: [{ rotate: "12deg" }] }}
        />
      ))}
    </>
  );
}

function Snow() {
  return (
    <>
      {DROPS.map((d, i) => (
        <Fall
          key={i}
          secs={7 + (i % 4)}
          delay={d.delay * 6}
          dx={-30 + (i % 3) * 14}
          dy={130}
          style={{ right: `${d.right}%`, top: `${d.top}%`, width: 3 + (i % 3), height: 3 + (i % 3), borderRadius: 3, backgroundColor: "rgba(255,255,255,0.75)" }}
        />
      ))}
    </>
  );
}

function Fog() {
  return (
    <>
      {[12, 30, 48].map((top, i) => (
        <Drift key={top} secs={18 + i * 6} delay={i * 3} style={{ right: "-10%", top: `${top}%` }}>
          <Glow w={260} h={34} color={[255, 255, 255]} alpha={0.16} id={`fog${i}`} />
        </Drift>
      ))}
    </>
  );
}

function Flash() {
  const v = useLoop(7000);
  const anim = useAnimatedStyle(() => {
    const t = v.value;
    return { opacity: t > 0.88 && t < 0.9 ? 0.35 : t > 0.93 && t < 0.95 ? 0.2 : 0 };
  });
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#fff" }, anim]} />;
}

function Scene({ weather }: { weather: CurrentWeather }) {
  const { scene, isDay, cover, wind, season, band } = weather;
  const plan = cloudPlan(scene, cover, wind);
  const mood = vibe(season, band);
  const night = !isDay;
  // Monsoon skies stay heavy even when the forecast says part cloudy
  const heavy = mood.accent === "heavy" && (scene === "clear" || scene === "partly" || scene === "cloudy");
  const calmAccent = !heavy && mood.accent && mood.accent !== "heavy" ? mood.accent : null;

  switch (scene) {
    case "clear":
    case "partly":
    case "cloudy":
      return (
        <>
          {scene !== "cloudy" && (isDay ? <Sun tone={mood.sun} /> : <Moon />)}
          <Haze amount={mood.haze} night={night} />
          <Clouds plan={heavy ? { ...plan, puffs: Math.max(plan.puffs, 4), streaks: 0, drift: Math.round(plan.drift * 0.7) } : plan} tone={heavy ? "grey" : "light"} night={night} />
          {calmAccent && <SeasonAccent kind={calmAccent} night={night} />}
        </>
      );
    case "fog":
      return <Fog />;
    case "drizzle":
      return (
        <>
          <Clouds plan={plan} tone="grey" night={night} />
          <Rain light />
        </>
      );
    case "rain":
      return (
        <>
          <Clouds plan={plan} tone="grey" night={night} />
          <Rain />
        </>
      );
    case "snow":
      return (
        <>
          <Clouds plan={plan} night={night} />
          <Snow />
        </>
      );
    case "storm":
      return (
        <>
          <Clouds plan={plan} tone="dark" night={night} />
          <Rain />
          <Flash />
        </>
      );
  }
}

/**
 * Behind the greeting card: a top-right → bottom-left tint by time of day and, once the weather is
 * known, a weather scene in the top-right so the greeting stays clear.
 */
export function WeatherBackdrop({ hour, weather }: { hour: number; weather: CurrentWeather | null }) {
  const phase = dayPhase(hour);
  const [top, mid] = SKY[phase][weather && GREY.includes(weather.scene) ? "grey" : "clear"];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <LinearGradient
        colors={[rgba(top), rgba(mid), rgba(mid, 0)]}
        locations={[0, 0.32, 0.62]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {weather && (
        <View key={`${weather.scene}-${weather.isDay}`} style={StyleSheet.absoluteFill}>
          <Scene weather={weather} />
        </View>
      )}
    </View>
  );
}
