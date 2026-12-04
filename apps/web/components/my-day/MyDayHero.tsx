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
    <section className="glass rounded-2xl p-5 sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-10">
        <div>
          {/* Mono + tabular digits keep every second the same width: no layout shift */}
          <p className="font-mono text-6xl font-light tabular-nums tracking-tight sm:text-7xl">
            <time dateTime={now?.toISOString()}>{now ? formatDate(now, "HH:mm") : "--:--"}</time>
            <span className="text-3xl text-muted-foreground sm:text-4xl">:{now ? formatDate(now, "ss") : "--"}</span>
          </p>
          <p className={cn("mt-1 text-sm text-muted-foreground", !now && "invisible")}>
            {now ? formatDate(now, "EEEE, MMMM d") : "Loading"}
          </p>
        </div>

        <div className="min-w-0 space-y-3">
          <h2 className={cn("text-xl font-medium", !now && "invisible")}>
            {greetingFor((now ?? new Date(0)).getHours())}
            {firstName ? `, ${firstName}` : ""}
          </h2>
          <figure className="rounded-xl border border-white/10 bg-black/40 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
            <blockquote className="space-y-2">
              <p lang="ar" dir="rtl" className="text-right text-2xl leading-[2.1] sm:text-[1.7rem]">
                {quote.arabic}
              </p>
              <p className="text-sm italic text-muted-foreground">{quote.transliteration}</p>
              <p className="text-sm">{quote.meaning}</p>
            </blockquote>
            <figcaption className="mt-3 font-mono text-[11px] text-muted-foreground">{quote.source}</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
