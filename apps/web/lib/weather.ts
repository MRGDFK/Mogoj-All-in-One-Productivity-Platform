// Weather for the My Day greeting card. Codes are WMO weather interpretation codes, as returned
// by Open-Meteo's `weather_code`.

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

export function isStale(fetchedAt: number, now: number, maxAge = WEATHER_MAX_AGE_MS): boolean {
  return now - fetchedAt >= maxAge;
}

export interface WeatherPreview {
  scene: WeatherScene | null;
  hour: number;
  isDay: boolean;
}

/** Dev-only `?weather=rain&hour=10` switch for previewing scenes without a real location. */
export function parseWeatherPreview(search: string): WeatherPreview | null {
  const params = new URLSearchParams(search);
  const rawScene = params.get("weather");
  const rawHour = params.get("hour");
  const scene = (WEATHER_SCENES as readonly string[]).includes(rawScene ?? "") ? (rawScene as WeatherScene) : null;
  const hour = rawHour !== null && /^\d{1,2}$/.test(rawHour) && Number(rawHour) <= 23 ? Number(rawHour) : null;
  if (hour === null || (rawScene !== null && scene === null)) return null;
  return { scene, hour, isDay: hour >= 6 && hour <= 19 };
}
