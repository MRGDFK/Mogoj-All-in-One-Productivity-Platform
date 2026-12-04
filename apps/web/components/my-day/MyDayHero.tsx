"use client";

import { useEffect, useState } from "react";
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

export function MyDayHero() {
  const now = useSecondClock();
  const { user } = useAuthContext();
  const firstName = user?.name.trim().split(/\s+/)[0];
  const quote = QUOTES[0]!;

  return (
    <section className="glass rounded-2xl px-5 py-6 sm:px-8 sm:py-7">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className={cn("min-w-0", !now && "invisible")}>
          <h2 className="text-3xl font-medium leading-tight tracking-[-0.02em] text-balance sm:text-[2.5rem]">
            {greetingFor((now ?? new Date(0)).getHours())},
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
