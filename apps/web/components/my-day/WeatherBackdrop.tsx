"use client";

import type { CurrentWeather } from "@/hooks/useWeather";
import { dayPhase, type DayPhase, type WeatherScene } from "@/lib/weather";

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
@keyframes wx-flash { 0%,88%,100% { opacity: 0 } 90% { opacity: .35 } 92% { opacity: 0 } 94% { opacity: .2 } }
.wx-fade { animation: wx-fade .8s cubic-bezier(.22,1,.36,1) both }
@media (prefers-reduced-motion: reduce) { .wx-anim { animation: none !important } }
`;

const STARS = [
  [12, 14], [22, 30], [30, 10], [8, 40], [40, 22], [18, 52], [48, 8], [36, 44], [56, 30], [26, 64],
] as const;

function Cloud({ className, style, tone = "light" }: { className?: string; style?: React.CSSProperties; tone?: "light" | "dark" }) {
  return (
    <svg viewBox="0 0 100 60" className={className} style={style} aria-hidden>
      <g fill={tone === "dark" ? "rgb(60 66 88)" : "rgb(235 240 255)"} opacity={tone === "dark" ? 0.5 : 0.1}>
        <circle cx="30" cy="38" r="18" />
        <circle cx="52" cy="28" r="24" />
        <circle cx="74" cy="40" r="16" />
        <rect x="30" y="36" width="44" height="20" rx="10" />
      </g>
    </svg>
  );
}

function Sun() {
  return (
    <div className="absolute -right-24 -top-28 size-72" aria-hidden>
      <div
        className="wx-anim absolute inset-0 rounded-full opacity-60"
        style={{
          background: "repeating-conic-gradient(rgb(255 210 120 / 0.18) 0deg 6deg, transparent 6deg 18deg)",
          maskImage: "radial-gradient(circle, transparent 22%, #000 30%, transparent 70%)",
          WebkitMaskImage: "radial-gradient(circle, transparent 22%, #000 30%, transparent 70%)",
          animation: "wx-spin 90s linear infinite",
        }}
      />
      <div
        className="wx-anim absolute inset-0 rounded-full"
        style={{
          background: "radial-gradient(circle, rgb(255 226 150 / 0.55) 0%, rgb(255 196 100 / 0.26) 24%, transparent 64%)",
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

function Clouds({ dark = false, many = false }: { dark?: boolean; many?: boolean }) {
  const tone = dark ? "dark" : "light";
  return (
    <>
      <Cloud tone={tone} className="wx-anim absolute right-[-6%] top-[-22%] w-56" style={{ animation: "wx-drift 26s ease-in-out infinite" }} />
      <Cloud tone={tone} className="wx-anim absolute right-[24%] top-[-6%] w-44" style={{ animation: "wx-drift 34s ease-in-out -8s infinite" }} />
      {many && (
        <Cloud tone={tone} className="wx-anim absolute right-[40%] top-[4%] w-36" style={{ animation: "wx-drift 30s ease-in-out -15s infinite" }} />
      )}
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

function Scene({ scene, isDay }: { scene: WeatherScene; isDay: boolean }) {
  switch (scene) {
    case "clear":
      return isDay ? <Sun /> : <Moon />;
    case "partly":
      return (
        <>
          {isDay ? <Sun /> : <Moon />}
          <Clouds />
        </>
      );
    case "cloudy":
      return <Clouds many />;
    case "fog":
      return <Fog />;
    case "drizzle":
      return (
        <>
          <Clouds />
          <Rain light />
        </>
      );
    case "rain":
      return (
        <>
          <Clouds many />
          <Rain />
        </>
      );
    case "snow":
      return (
        <>
          <Clouds />
          <Snow />
        </>
      );
    case "storm":
      return (
        <>
          <Clouds dark many />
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
          <Scene scene={weather.scene} isDay={weather.isDay} />
        </div>
      )}
    </div>
  );
}
