// Weather logic for the My Day hero. Copied from apps/web/lib/weather.ts (keep the two in step); WMO codes as returned by Open-Meteo.


export const WEATHER_SCENES = ["clear", "partly", "cloudy", "fog", "drizzle", "rain", "snow", "storm"] as const;
export type WeatherScene = (typeof WEATHER_SCENES)[number];
export type DayPhase = "dawn" | "day" | "dusk" | "night";

export const WEATHER_MAX_AGE_MS = 30 * 60_000;

export function weatherScene(code: number): WeatherScene {
  if (code <= 1) return "clear";
  if (code === 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95 && code <= 99) return "storm";
  return "cloudy";
}

const LABELS: Record<number, string> = {
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Freezing fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Heavy drizzle",
  56: "Freezing drizzle",
  57: "Freezing drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  66: "Freezing rain",
  67: "Freezing rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Light showers",
  81: "Showers",
  82: "Heavy showers",
  85: "Snow showers",
  86: "Snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with hail",
  99: "Thunderstorm with hail",
};

export function weatherLabel(code: number, isDay: boolean): string {
  if (code === 0) return isDay ? "Sunny" : "Clear";
  return LABELS[code] ?? "Cloudy";
}

/** Dawn 5–7, day 8–16, dusk 17–19, night 20–4 (local hours). */
export function dayPhase(hour: number): DayPhase {
  if (hour >= 5 && hour <= 7) return "dawn";
  if (hour >= 8 && hour <= 16) return "day";
  if (hour >= 17 && hour <= 19) return "dusk";
  return "night";
}

export function formatTemp(celsius: number): string {
  const whole = Math.round(celsius);
  return `${whole === 0 ? 0 : whole}°C`;
}

/** 2 decimals ≈ 1 km: enough for weather, less precise than the device's fix. */
export function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

export type Season = "winter" | "spring" | "summer" | "autumn" | "monsoon" | "cool" | "hot";
export type FeelBand = "cold" | "cool" | "mild" | "warm" | "hot";
export type Accent = "mist" | "shimmer" | "leaves" | "petals" | "heavy" | null;

/**
 * Season by month (1-12) and latitude. Near the tropics the year is dry-cool, hot, monsoon and a
 * short post-monsoon autumn (Dhaka); elsewhere the four meteorological seasons, flipped south.
 */
export function seasonFor(month: number, lat: number): Season {
  if (Math.abs(lat) < 25) {
    if (month >= 6 && month <= 9) return "monsoon";
    if (month === 10) return "autumn";
    if (month >= 3 && month <= 5) return "hot";
    return "cool";
  }
  const m = lat < 0 ? ((month + 5) % 12) + 1 : month;
  if (m === 12 || m <= 2) return "winter";
  if (m <= 5) return "spring";
  if (m <= 8) return "summer";
  return "autumn";
}

/** How the "feels like" temperature (°C) reads. */
export function feelBand(apparent: number): FeelBand {
  if (apparent < 10) return "cold";
  if (apparent < 18) return "cool";
  if (apparent < 27) return "mild";
  if (apparent <= 32) return "warm";
  return "hot";
}

const DEFAULT_COVER: Record<WeatherScene, number> = { clear: 5, partly: 45, cloudy: 90, fog: 100, drizzle: 90, rain: 95, snow: 90, storm: 100 };

export interface CloudPlan {
  /** Soft cloud puffs, 0-5. */
  puffs: number;
  /** Thin high streaks on clear and part-cloudy skies. */
  streaks: number;
  opacity: number;
  /** Seconds per drift cycle: more wind, faster, never under 12. */
  drift: number;
}

/** What to draw for the sky: cloud cover (0-100) when the forecast gives it, else the scene's typical cover. */
export function cloudPlan(scene: WeatherScene, cover: number | undefined, wind: number | undefined): CloudPlan {
  const c = Math.min(100, Math.max(0, cover ?? DEFAULT_COVER[scene]));
  return {
    puffs: scene === "fog" ? 0 : Math.min(5, Math.round(c / 20)),
    streaks: scene === "clear" || scene === "partly" ? (c < 50 ? 2 : 1) : 0,
    opacity: Math.round((0.22 + (c / 100) * 0.2) * 100) / 100,
    drift: Math.round(60 - Math.min(wind ?? 8, 40) * 1.2),
  };
}

const HAZE: Record<Season, number> = { cool: 0.5, winter: 0.35, monsoon: 0.2, hot: 0.3, autumn: 0.25, spring: 0.15, summer: 0.2 };

/** The mood of the day: how hazy, how hot the sun looks, and the one seasonal accent to draw. */
export function vibe(season: Season, band: FeelBand): { haze: number; sun: "soft" | "bright" | "hot"; accent: Accent } {
  const accent: Accent =
    season === "cool" || season === "winter"
      ? "mist"
      : season === "hot"
        ? "shimmer"
        : season === "monsoon"
          ? "heavy"
          : season === "autumn"
            ? "leaves"
            : season === "spring"
              ? "petals"
              : band === "warm" || band === "hot"
                ? "shimmer"
                : null;
  return { haze: HAZE[season], sun: band === "hot" ? "hot" : band === "warm" ? "bright" : "soft", accent };
}

export interface WeatherPreview {
  scene: WeatherScene | null;
  hour: number;
  isDay: boolean;
  /** Cloud cover %, feels-like °C, month 1-12 and latitude, when given. */
  cover?: number;
  apparent?: number;
  month?: number;
  lat?: number;
}

const NUM = /^-?\d+(\.\d+)?$/;
function num(raw: string | null, min: number, max: number): number | null {
  if (raw === null || !NUM.test(raw)) return null;
  const n = Number(raw);
  return n >= min && n <= max ? n : null;
}

/** Dev-only `?weather=rain&hour=10&cover=60&temp=24&month=12&lat=23.8` switch for previewing scenes without a real location. */
export function parseWeatherPreview(search: string): WeatherPreview | null {
  const params = new URLSearchParams(search);
  const rawScene = params.get("weather");
  const rawHour = params.get("hour");
  const scene = (WEATHER_SCENES as readonly string[]).includes(rawScene ?? "") ? (rawScene as WeatherScene) : null;
  const hour = rawHour !== null && /^\d{1,2}$/.test(rawHour) && Number(rawHour) <= 23 ? Number(rawHour) : null;
  if (hour === null || (rawScene !== null && scene === null)) return null;
  const cover = num(params.get("cover"), 0, 100);
  const apparent = num(params.get("temp"), -60, 60);
  const month = num(params.get("month"), 1, 12);
  const lat = num(params.get("lat"), -90, 90);
  return {
    scene,
    hour,
    isDay: hour >= 6 && hour <= 19,
    ...(cover !== null && { cover }),
    ...(apparent !== null && { apparent }),
    ...(month !== null && Number.isInteger(month) && { month }),
    ...(lat !== null && { lat }),
  };
}
