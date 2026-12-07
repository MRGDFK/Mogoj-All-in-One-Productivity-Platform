"use client";

import { useEffect, useState } from "react";
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, MapPin, Moon, Sun, type LucideIcon } from "lucide-react";
import { useWeather, type CurrentWeather } from "@/hooks/useWeather";
import { WeatherBackdrop } from "@/components/my-day/WeatherBackdrop";
import { useAuthContext } from "@/providers/AuthProvider";
import { greetingFor } from "@/lib/journalDay";
import { QUOTES } from "@/lib/quotes";
import { cn, formatDate } from "@/lib/utils";

/** Ticks on each wall-clock second. null until mounted (the server doesn't know the viewer's time). */
function useSecondClock(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(new Date());
      id = setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    tick();
    return () => clearTimeout(id);
  }, []);
  return now;
}

function weatherIcon({ scene, isDay }: CurrentWeather): LucideIcon {
  switch (scene) {
    case "clear":
      return isDay ? Sun : Moon;
    case "partly":
      return isDay ? CloudSun : CloudMoon;
    case "fog":
      return CloudFog;
    case "drizzle":
      return CloudDrizzle;
    case "rain":
      return CloudRain;
    case "snow":
      return CloudSnow;
    case "storm":
      return CloudLightning;
    default:
      return Cloud;
  }
}

/** Temperature + condition when known; otherwise the opt-in button (the browser asks only on click). */
function WeatherLine({ weather, status, locate }: Pick<ReturnType<typeof useWeather>, "weather" | "status" | "locate">) {
  if (weather) {
    const Icon = weatherIcon(weather);
    return (
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground sm:justify-end">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        <span className="tabular-nums text-foreground/90">{weather.temp}</span>
        <span aria-hidden>·</span>
        <span>{weather.label}</span>
      </p>
    );
  }
  if (status === "idle" || status === "locating") {
    return (
      <button
        type="button"
        onClick={locate}
        disabled={status === "locating"}
        className="mt-1.5 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-xs text-muted-foreground outline-none transition-colors duration-(--dur-fast) hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60"
      >
        <MapPin className="h-3.5 w-3.5" aria-hidden />
        {status === "locating" ? "Finding your location…" : "Show local weather"}
      </button>
    );
  }
  return null;
}

export function MyDayHero() {
  const now = useSecondClock();
  const { weather, status, locate, previewHour } = useWeather();
  const { user } = useAuthContext();
  const firstName = user?.name.trim().split(/\s+/)[0];
  const quote = QUOTES[0]!;

  return (
    <section className="glass relative isolate overflow-hidden rounded-2xl px-5 py-6 sm:px-8 sm:py-7">
      {/* Rendered after mount only: the server doesn't know the viewer's time or weather */}
      {now && <WeatherBackdrop hour={previewHour ?? now.getHours()} weather={weather} />}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className={cn("min-w-0", !now && "invisible")}>
          <h2 className="text-3xl font-medium leading-tight tracking-[-0.02em] text-balance sm:text-[2.5rem]">
            {greetingFor(previewHour ?? (now ?? new Date(0)).getHours())},
            {firstName && (
              <span className="block text-brand">
                {firstName}{" "}
                <span role="img" aria-label="waving hand" className="inline-block text-[0.8em]">
                  👋
                </span>
              </span>
            )}
          </h2>
          <p className="mt-3 text-sm text-muted-foreground">Focus · Plan · Execute · Succeed</p>
        </div>

        <div className="shrink-0 sm:text-right">
          {/* Tabular figures keep each minute the same width: no layout shift */}
          <p className="flex items-baseline gap-1.5 tabular-nums sm:justify-end">
            <time
              dateTime={now?.toISOString()}
              className="text-6xl font-extralight leading-none tracking-[-0.03em] sm:text-7xl"
            >
              {now ? formatDate(now, "hh:mm") : "--:--"}
            </time>
            <span className="text-sm font-medium text-brand">{now ? formatDate(now, "a") : "AM"}</span>
          </p>
          <p className={cn("mt-2 text-sm text-muted-foreground", !now && "invisible")}>
            {now ? formatDate(now, "EEEE, MMMM d, yyyy") : "Loading"}
          </p>
          <WeatherLine weather={weather} status={status} locate={locate} />
        </div>
      </div>

      <figure className="mt-6 border-t border-white/[0.08] pt-5">
        <blockquote className="space-y-2 text-muted-foreground">
          {/* Still reads right-to-left, but sits on the same left edge as the lines below */}
          <p lang="ar" dir="rtl" className="w-fit max-w-full text-xl leading-[2] text-foreground/75 sm:text-2xl">
            {quote.arabic}
          </p>
          <p className="max-w-[70ch] text-sm italic leading-relaxed">{quote.meaning}</p>
          <p className="max-w-[70ch] text-xs italic leading-relaxed text-muted-foreground/80">{quote.transliteration}</p>
        </blockquote>
        <figcaption className="mt-2 text-xs text-muted-foreground/80">— {quote.source}</figcaption>
      </figure>
    </section>
  );
}
