"use client";

import type { CurrentWeather } from "@/hooks/useWeather";
import { cloudPlan, dayPhase, vibe, type Accent, type CloudPlan, type DayPhase, type WeatherScene } from "@/lib/weather";

// Top-right colour of the corner-to-corner gradient, per time of day; muted when the sky is grey.
const SKY: Record<DayPhase, { clear: [string, string]; grey: [string, string] }> = {
  dawn: { clear: ["rgb(255 170 120 / 0.30)", "rgb(190 120 200 / 0.12)"], grey: ["rgb(190 160 160 / 0.24)", "rgb(140 130 160 / 0.10)"] },
  day: { clear: ["rgb(110 175 255 / 0.40)", "rgb(124 156 255 / 0.16)"], grey: ["rgb(140 155 180 / 0.26)", "rgb(120 130 150 / 0.10)"] },
  dusk: { clear: ["rgb(255 140 90 / 0.28)", "rgb(150 90 170 / 0.14)"], grey: ["rgb(170 130 130 / 0.22)", "rgb(120 100 140 / 0.10)"] },
  night: { clear: ["rgb(70 90 190 / 0.32)", "rgb(40 40 120 / 0.14)"], grey: ["rgb(80 90 120 / 0.28)", "rgb(50 55 80 / 0.12)"] },
};
const GREY: WeatherScene[] = ["cloudy", "fog", "drizzle", "rain", "storm", "snow"];

// The weather art lives in the top-right half only, fading out before the quote
const HALF_MASK = "linear-gradient(to bottom left, #000 0%, #000 28%, transparent 58%)";

const CSS = `
@keyframes wx-fade { from { opacity: 0 } to { opacity: 1 } }
@keyframes wx-pulse { 0%,100% { transform: scale(1) } 50% { transform: scale(1.05) } }
@keyframes wx-spin { to { transform: rotate(360deg) } }
@keyframes wx-drift { 0%,100% { transform: translateX(0) } 50% { transform: translateX(-22px) } }
@keyframes wx-rain { to { background-position: 0 64px, 9px 48px } }
@keyframes wx-snow { to { background-position: 0 120px, 20px 90px } }
@keyframes wx-twinkle { 0%,100% { opacity: .25 } 50% { opacity: .9 } }
@keyframes wx-leaf { 0% { transform: translate(0,-12px) rotate(0); opacity: 0 } 12% { opacity: .55 } 85% { opacity: .4 } 100% { transform: translate(-90px,170px) rotate(240deg); opacity: 0 } }
@keyframes wx-breathe { 0%,100% { opacity: .6 } 50% { opacity: 1 } }
@keyframes wx-flash { 0%,88%,100% { opacity: 0 } 90% { opacity: .35 } 92% { opacity: 0 } 94% { opacity: .2 } }
.wx-fade { animation: wx-fade .8s cubic-bezier(.22,1,.36,1) both }
@media (prefers-reduced-motion: reduce) { .wx-anim { animation: none !important } }
`;

const STARS = [
  [12, 14], [22, 30], [30, 10], [8, 40], [40, 22], [18, 52], [48, 8], [36, 44], [56, 30], [26, 64],
] as const;

/** One soft puff: overlapping discs, lightly blurred so the edge reads as vapour, not a cut-out. */
function Cloud({ className, style, fill, opacity }: { className?: string; style?: React.CSSProperties; fill: string; opacity: number }) {
  return (
    <svg viewBox="0 0 100 60" className={className} style={{ filter: "blur(2.5px)", ...style }} aria-hidden>
      <g fill={fill} opacity={opacity}>
        <circle cx="30" cy="38" r="18" />
        <circle cx="52" cy="28" r="24" />
        <circle cx="74" cy="40" r="16" />
        <rect x="30" y="36" width="44" height="20" rx="10" />
      </g>
    </svg>
  );
}

// How the sun reads by how warm the day feels: a mild day is soft and low-key, a hot one is fierce
const SUN_TONE = {
  soft: { rays: 0.14, core: ["rgb(255 232 180 / 0.46)", "rgb(255 205 130 / 0.2)"] },
  bright: { rays: 0.18, core: ["rgb(255 226 150 / 0.55)", "rgb(255 196 100 / 0.26)"] },
  hot: { rays: 0.24, core: ["rgb(255 196 120 / 0.66)", "rgb(255 160 80 / 0.34)"] },
} as const;

function Sun({ tone }: { tone: keyof typeof SUN_TONE }) {
  const t = SUN_TONE[tone];
  return (
    <div className="absolute -right-24 -top-28 size-72" aria-hidden>
      <div
        className="wx-anim absolute inset-0 rounded-full opacity-60"
        style={{
          background: `repeating-conic-gradient(rgb(255 210 120 / ${t.rays}) 0deg 6deg, transparent 6deg 18deg)`,
          maskImage: "radial-gradient(circle, transparent 22%, #000 30%, transparent 70%)",
          WebkitMaskImage: "radial-gradient(circle, transparent 22%, #000 30%, transparent 70%)",
          animation: "wx-spin 90s linear infinite",
        }}
      />
      <div
        className="wx-anim absolute inset-0 rounded-full"
        style={{
          background: `radial-gradient(circle, ${t.core[0]} 0%, ${t.core[1]} 24%, transparent 64%)`,
          animation: "wx-pulse 7s ease-in-out infinite",
        }}
      />
    </div>
  );
}

function Moon() {
  return (
    <>
      <div
        className="absolute right-[27%] top-[12%] size-12 rounded-full"
        style={{ boxShadow: "inset -14px -6px 0 0 rgb(232 236 248 / 0.85)", filter: "drop-shadow(0 0 18px rgb(200 210 255 / 0.35))" }}
        aria-hidden
      />
      {STARS.map(([right, top], i) => (
        <span
          key={i}
          className="wx-anim absolute size-[3px] rounded-full bg-white"
          style={{ right: `${right}%`, top: `${top}%`, animation: `wx-twinkle ${3 + (i % 4)}s ease-in-out ${i * 0.4}s infinite` }}
          aria-hidden
        />
      ))}
    </>
  );
}

// Where the puffs sit (right %, top %, width rem), in the order they appear as cover grows
const PUFF_SPOTS = [
  [12, 2, 13],
  [32, -8, 11],
  [-2, 24, 10],
  [46, 12, 9],
  [58, -12, 8],
] as const;
const STREAK_SPOTS = [
  [6, 20, 20, -4],
  [30, 32, 15, -2],
] as const;

type CloudTone = "light" | "grey" | "dark";
const CLOUD_FILL: Record<CloudTone, string> = { light: "rgb(238 243 255)", grey: "rgb(170 178 200)", dark: "rgb(60 66 88)" };

/** Puffs and thin high streaks, counted and drifted by cloudPlan (real cloud cover and wind). */
function Clouds({ plan, tone = "light", night = false }: { plan: CloudPlan; tone?: CloudTone; night?: boolean }) {
  const fill = night && tone === "light" ? "rgb(190 202 240)" : CLOUD_FILL[tone];
  const opacity = tone === "dark" ? Math.max(plan.opacity, 0.5) : plan.opacity;
  return (
    <>
      {PUFF_SPOTS.slice(0, plan.puffs).map(([right, top, w], i) => (
        <Cloud
          key={i}
          fill={fill}
          opacity={opacity}
          className="wx-anim absolute"
          style={{ right: `${right}%`, top: `${top}%`, width: `${w}rem`, animation: `wx-drift ${plan.drift + i * 7}s ease-in-out ${-i * 6}s infinite` }}
        />
      ))}
      {STREAK_SPOTS.slice(0, plan.streaks).map(([right, top, w, rot], i) => (
        <div
          key={i}
          className="wx-anim absolute h-3 rounded-full"
          style={{
            right: `${right}%`,
            top: `${top}%`,
            width: `${w}rem`,
            transform: `rotate(${rot}deg)`,
            background: `radial-gradient(closest-side, ${night ? "rgb(190 202 240 / 0.30)" : "rgb(238 243 255 / 0.34)"}, transparent)`,
            filter: "blur(3px)",
            animation: `wx-drift ${plan.drift * 1.6 + i * 9}s ease-in-out ${-i * 11}s infinite`,
          }}
          aria-hidden
        />
      ))}
    </>
  );
}

/** A milky low band on calm days; stronger in the cool, hazy seasons. */
function Haze({ amount, night }: { amount: number; night: boolean }) {
  const color = night ? `rgb(150 170 230 / ${0.34 * amount})` : `rgb(255 240 215 / ${0.55 * amount})`;
  return <div className="absolute -right-16 top-[34%] h-28 w-[78%] rounded-full blur-2xl" style={{ background: color }} aria-hidden />;
}

const LEAVES = [
  [6, 4, 17, 0],
  [14, 10, 21, -5],
  [22, 2, 19, -9],
  [32, 8, 24, -13],
  [42, 5, 20, -3],
] as const;

/** The season's one accent, kept light: mist, heat shimmer, or a few leaves or petals drifting down. */
function SeasonAccent({ kind, night }: { kind: Exclude<Accent, "heavy" | null>; night: boolean }) {
  if (kind === "mist") {
    return (
      <>
        {[22, 44].map((top, i) => (
          <div
            key={top}
            className="wx-anim absolute right-[-12%] h-6 w-[62%] rounded-full blur-xl"
            style={{
              top: `${top}%`,
              background: night ? "rgb(170 185 235 / 0.10)" : "rgb(255 245 225 / 0.14)",
              animation: `wx-drift ${40 + i * 14}s ease-in-out ${-i * 9}s infinite`,
            }}
            aria-hidden
          />
        ))}
      </>
    );
  }
  if (kind === "shimmer") {
    return (
      <div
        className="wx-anim absolute -right-10 top-[16%] h-40 w-72 rounded-full blur-3xl"
        style={{ background: "rgb(255 170 90 / 0.14)", animation: "wx-breathe 6s ease-in-out infinite" }}
        aria-hidden
      />
    );
  }
  const leaf = kind === "leaves";
  return (
    <>
      {LEAVES.map(([right, top, secs, delay], i) => (
        <span
          key={i}
          className="wx-anim absolute block"
          style={{
            right: `${right}%`,
            top: `${top}%`,
            width: leaf ? 10 : 7,
            height: leaf ? 6 : 4,
            borderRadius: leaf ? "70% 0 70% 0" : "50%",
            background: leaf ? (i % 2 ? "rgb(214 150 70)" : "rgb(190 110 60)") : night ? "rgb(230 210 235)" : "rgb(255 205 220)",
            opacity: 0,
            animation: `wx-leaf ${secs}s ease-in-out ${delay}s infinite`,
          }}
          aria-hidden
        />
      ))}
    </>
  );
}

const streaks = (alpha: number) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='64'><g stroke='rgb(190,210,255)' stroke-opacity='${alpha}' stroke-width='1.2' stroke-linecap='round'><line x1='8' y1='4' x2='5' y2='18'/><line x1='30' y1='22' x2='27' y2='36'/><line x1='20' y1='44' x2='17' y2='58'/><line x1='42' y1='8' x2='39' y2='22'/></g></svg>`,
  )}")`;

function Rain({ light = false }: { light?: boolean }) {
  return (
    <div
      className="wx-anim absolute inset-0"
      style={{
        backgroundImage: light ? streaks(0.35) : `${streaks(0.55)}, ${streaks(0.35)}`,
        backgroundSize: light ? "64px 64px" : "48px 64px, 36px 48px",
        animation: `wx-rain ${light ? 1 : 0.6}s linear infinite`,
      }}
      aria-hidden
    />
  );
}

// Scattered flakes of mixed sizes, so the pattern doesn't read as a grid
const flakes = (size: number, alpha: number, dots: [number, number, number][]) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><g fill='white' fill-opacity='${alpha}'>${dots
      .map(([x, y, r]) => `<circle cx='${x}' cy='${y}' r='${r}'/>`)
      .join("")}</g></svg>`,
  )}")`;

function Snow() {
  return (
    <div
      className="wx-anim absolute inset-0"
      style={{
        backgroundImage: `${flakes(120, 0.75, [[14, 20, 1.8], [70, 8, 1.2], [96, 52, 2], [38, 74, 1.4], [84, 104, 1.6]])}, ${flakes(90, 0.45, [[22, 40, 1], [60, 70, 1.2], [80, 18, 0.9]])}`,
        backgroundSize: "120px 120px, 90px 90px",
        animation: "wx-snow 10s linear infinite",
      }}
      aria-hidden
    />
  );
}

function Fog() {
  return (
    <>
      {[12, 30, 48].map((top, i) => (
        <div
          key={top}
          className="wx-anim absolute right-[-10%] h-8 w-[70%] rounded-full bg-white/[0.09] blur-md"
          style={{ top: `${top}%`, animation: `wx-drift ${18 + i * 6}s ease-in-out ${-i * 5}s infinite` }}
          aria-hidden
        />
      ))}
    </>
  );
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
          <div className="wx-anim absolute inset-0 bg-white" style={{ animation: "wx-flash 7s linear infinite", opacity: 0 }} aria-hidden />
        </>
      );
  }
}

/**
 * Behind the greeting card: a top-right → bottom-left gradient coloured by the time of day, and,
 * once the weather is known, a weather scene kept to the top-right half so the quote stays clear.
 */
export function WeatherBackdrop({ hour, weather }: { hour: number; weather: CurrentWeather | null }) {
  const phase = dayPhase(hour);
  const [top, mid] = SKY[phase][weather && GREY.includes(weather.scene) ? "grey" : "clear"];
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]" aria-hidden>
      <style href="mogoj-weather-backdrop" precedence="default">
        {CSS}
      </style>
      <div
        className="absolute inset-0 transition-[background] duration-700"
        style={{ background: `linear-gradient(to bottom left, ${top} 0%, ${mid} 32%, transparent 62%)` }}
      />
      {weather && (
        <div key={`${weather.scene}-${weather.isDay}`} className="wx-fade absolute inset-0" style={{ maskImage: HALF_MASK, WebkitMaskImage: HALF_MASK }}>
          <Scene weather={weather} />
        </div>
      )}
    </div>
  );
}
