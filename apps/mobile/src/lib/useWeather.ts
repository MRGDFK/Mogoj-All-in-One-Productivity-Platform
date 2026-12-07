import { useCallback, useEffect, useRef, useState } from "react";
import * as Location from "expo-location";
import Storage from "expo-sqlite/kv-store";
import { useQuery } from "@tanstack/react-query";
import {
  WEATHER_MAX_AGE_MS,
  feelBand,
  formatTemp,
  roundCoord,
  seasonFor,
  weatherLabel,
  weatherScene,
  type FeelBand,
  type Season,
  type WeatherScene,
} from "./weather";

/** checking → idle (ask with a button) | ready | denied; locating while the system asks. */
export type LocationStatus = "checking" | "idle" | "locating" | "ready" | "denied";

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

// Rounded coordinates only (about 1 km), kept on this phone so later visits don't ask again.
// Listed in CACHE_KEYS, so signing out forgets them.
const COORDS_KEY = "mogoj.weatherCoords";

async function readSavedCoords(): Promise<Coords | null> {
  try {
    const v = JSON.parse((await Storage.getItem(COORDS_KEY)) ?? "null") as Partial<Coords> | null;
    return typeof v?.lat === "number" && typeof v?.lon === "number" ? { lat: v.lat, lon: v.lon } : null;
  } catch {
    return null;
  }
}

/** Open-Meteo current conditions, straight from the phone: the Mogoj API never sees the location. */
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

/** Local weather for the My Day hero. Never asks for the location on its own: the button does. */
export function useWeather() {
  const [status, setStatus] = useState<LocationStatus>("checking");
  const [coords, setCoords] = useState<Coords | null>(null);
  const hasCoords = useRef(false);
  const alive = useRef(true);

  // A fix for the approximate place; the last known one is plenty for weather
  const fix = useCallback(async () => {
    const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
    const next = { lat: roundCoord(pos.coords.latitude), lon: roundCoord(pos.coords.longitude) };
    await Storage.setItem(COORDS_KEY, JSON.stringify(next));
    if (!alive.current) return;
    hasCoords.current = true;
    setCoords(next);
    setStatus("ready");
  }, []);

  const locate = useCallback(async () => {
    setStatus("locating");
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        if (alive.current) setStatus(perm.canAskAgain ? "idle" : "denied");
        return;
      }
      await fix();
    } catch {
      // No fix: keep the last known place if there is one
      if (alive.current) setStatus(hasCoords.current ? "ready" : "idle");
    }
  }, [fix]);

  useEffect(() => {
    alive.current = true;
    void (async () => {
      const saved = await readSavedCoords();
      if (!alive.current) return;
      if (saved) {
        hasCoords.current = true;
        setCoords(saved);
        setStatus("ready");
      }
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (!alive.current) return;
        if (perm.granted) await fix().catch(() => {});
        else if (!perm.canAskAgain) {
          await Storage.removeItem(COORDS_KEY);
          hasCoords.current = false;
          setCoords(null);
          setStatus("denied");
        } else if (!saved) setStatus("idle");
      } catch {
        if (alive.current && !saved) setStatus("idle");
      }
    })();
    return () => {
      alive.current = false;
    };
  }, [fix]);

  const query = useQuery({
    queryKey: ["weather", coords?.lat, coords?.lon],
    queryFn: () => fetchWeather(coords!),
    enabled: Boolean(coords),
    staleTime: WEATHER_MAX_AGE_MS,
    refetchInterval: WEATHER_MAX_AGE_MS,
    retry: 1,
  });

  return { status, locate, weather: query.data ?? null };
}
