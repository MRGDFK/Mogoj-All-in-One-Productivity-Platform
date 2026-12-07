"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  WEATHER_MAX_AGE_MS,
  feelBand,
  formatTemp,
  parseWeatherPreview,
  roundCoord,
  seasonFor,
  weatherLabel,
  weatherScene,
  type FeelBand,
  type Season,
  type WeatherPreview,
  type WeatherScene,
} from "@/lib/weather";

/** checking → idle (ask with a button) | ready | denied | unsupported; locating while the browser asks. */
export type LocationStatus = "checking" | "idle" | "locating" | "ready" | "denied" | "unsupported";

export interface CurrentWeather {
  scene: WeatherScene;
  isDay: boolean;
  label: string;
  temp: string;
  /** Cloud cover %, wind km/h; undefined when the forecast didn't give them. */
  cover?: number;
  wind?: number;
  season: Season;
  band: FeelBand;
}

interface Coords {
  lat: number;
  lon: number;
}

// Rounded coordinates only (≈1 km), kept on this device so later visits don't ask again
const COORDS_KEY = "mogoj:weather-coords";
// Dhaka, unless the preview gives `lat`
const PREVIEW_LAT = 23.8;
const PREVIEW_CODE: Record<WeatherScene, number> = { clear: 0, partly: 2, cloudy: 3, fog: 45, drizzle: 53, rain: 63, snow: 73, storm: 95 };

function readSavedCoords(): Coords | null {
  try {
    const v = JSON.parse(localStorage.getItem(COORDS_KEY) ?? "null") as Partial<Coords> | null;
    return typeof v?.lat === "number" && typeof v?.lon === "number" ? { lat: v.lat, lon: v.lon } : null;
  } catch {
    return null;
  }
}

/** Open-Meteo current conditions. Called straight from the browser: the Mogoj API never sees the location. */
async function fetchWeather({ lat, lon }: Coords): Promise<CurrentWeather> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,is_day,cloud_cover,wind_speed_10m`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather request failed (${res.status})`);
  const body = (await res.json()) as {
    current?: { temperature_2m?: unknown; apparent_temperature?: unknown; weather_code?: unknown; is_day?: unknown; cloud_cover?: unknown; wind_speed_10m?: unknown };
  };
  const { temperature_2m: temp, apparent_temperature: feels, weather_code: code, is_day: isDay, cloud_cover: cover, wind_speed_10m: wind } = body.current ?? {};
  // Outside data: check the shape before trusting it
  if (typeof temp !== "number" || typeof code !== "number") throw new Error("Unexpected weather response");
  const day = isDay === 1;
  return {
    scene: weatherScene(code),
    isDay: day,
    label: weatherLabel(code, day),
    temp: formatTemp(temp),
    cover: typeof cover === "number" ? cover : undefined,
    wind: typeof wind === "number" ? wind : undefined,
    season: seasonFor(new Date().getMonth() + 1, lat),
    band: feelBand(typeof feels === "number" ? feels : temp),
  };
}

export function useWeather() {
  const [status, setStatus] = useState<LocationStatus>("checking");
  const [coords, setCoords] = useState<Coords | null>(null);
  const [preview, setPreview] = useState<WeatherPreview | null>(null);
  const hasCoords = useRef(false);

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) return setStatus("unsupported");
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: roundCoord(pos.coords.latitude), lon: roundCoord(pos.coords.longitude) };
        localStorage.setItem(COORDS_KEY, JSON.stringify(next));
        hasCoords.current = true;
        setCoords(next);
        setStatus("ready");
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          localStorage.removeItem(COORDS_KEY);
          hasCoords.current = false;
          setCoords(null);
          setStatus("denied");
        } else {
          // Timeout or no fix: keep the last known place if there is one
          setStatus(hasCoords.current ? "ready" : "idle");
        }
      },
      { maximumAge: WEATHER_MAX_AGE_MS, timeout: 10_000 },
    );
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      const p = parseWeatherPreview(window.location.search);
      if (p) {
        setPreview(p);
        setStatus("ready");
        return;
      }
    }
    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      return;
    }
    const saved = readSavedCoords();
    if (saved) {
      hasCoords.current = true;
      setCoords(saved);
      setStatus("ready");
    }
    let cancelled = false;
    // Never prompt on page load: refresh silently when already allowed, otherwise wait for the button
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((p) => {
        if (cancelled) return;
        if (p.state === "granted") locate();
        else if (p.state === "denied") {
          hasCoords.current = false;
          setCoords(null);
          setStatus("denied");
        } else if (!saved) setStatus("idle");
      })
      .catch(() => !cancelled && !saved && setStatus("idle"));
    return () => {
      cancelled = true;
    };
  }, [locate]);

  const query = useQuery({
    queryKey: ["weather", coords?.lat, coords?.lon],
    queryFn: () => fetchWeather(coords!),
    enabled: Boolean(coords) && !preview,
    staleTime: WEATHER_MAX_AGE_MS,
    refetchInterval: WEATHER_MAX_AGE_MS,
    retry: 1,
  });

  const weather: CurrentWeather | null = preview
    ? preview.scene && {
        scene: preview.scene,
        isDay: preview.isDay,
        label: weatherLabel(PREVIEW_CODE[preview.scene], preview.isDay),
        temp: "21°C",
        cover: preview.cover,
        season: seasonFor(preview.month ?? new Date().getMonth() + 1, preview.lat ?? PREVIEW_LAT),
        band: feelBand(preview.apparent ?? 21),
      }
    : (query.data ?? null);

  return { status, locate, weather, previewHour: preview?.hour ?? null };
}
