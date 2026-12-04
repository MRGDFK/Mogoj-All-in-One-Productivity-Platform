"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useJournalDay, useJournalList } from "@/hooks/useJournal";
import { JournalEntryModal } from "@/components/journal/JournalEntryModal";
import { heatLevel, heatmapWeeks, journalStreak, type HeatCell } from "@/lib/journalHeatmap";
import { cn, formatDate } from "@/lib/utils";

const WEEKS = 16;
const MIN_WEEKS = 4;
// Day-label column (w-7) + its gap, and one week column (size-3.5) + its gap, in px
const LABELS_PX = 32;
const WEEK_PX = 18;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// --brand at rising strength; level 0 is an empty well
const LEVEL_MIX = [0, 28, 48, 72, 100];

const cellStyle = (level: number) =>
  level ? { background: `color-mix(in oklab, var(--brand) ${LEVEL_MIX[level]}%, transparent)` } : undefined;

const dayLabel = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return formatDate(new Date(y!, m! - 1, d!), "EEE, MMM d");
};

const tipText = (c: HeatCell) =>
  `${c.words === undefined ? "No entry" : `${c.words} ${c.words === 1 ? "word" : "words"}`} · ${dayLabel(c.day)}`;

/** GitHub-style grid of journal days for up to the last 16 weeks (as many as fit), with the writing streak. */
export function JournalHeatmap({ className, framed = true }: { className?: string; framed?: boolean }) {
  const today = useJournalDay();
  const { data: entries } = useJournalList();
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const [weekCount, setWeekCount] = useState(WEEKS);
  const gridArea = useRef<HTMLDivElement>(null);

  // Show only the weeks that fit, so a narrow column or phone never overflows
  useLayoutEffect(() => {
    const el = gridArea.current;
    if (!el) return;
    const fit = () =>
      setWeekCount(Math.max(MIN_WEEKS, Math.min(WEEKS, Math.floor((el.clientWidth - LABELS_PX + 4) / WEEK_PX))));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // A cleared entry keeps its row but isn't a logged day
  const logged = useMemo(() => (entries ?? []).filter((e) => e.wordCount > 0 || e.highlight), [entries]);
  const weeks = useMemo(
    () => (today ? heatmapWeeks(today, Object.fromEntries(logged.map((e) => [e.day, e.wordCount])), weekCount) : []),
    [today, logged, weekCount],
  );
  const streak = today ? journalStreak(logged.map((e) => e.day), today) : { current: 0, longest: 0 };
  const inRange = weeks.flat().filter((c) => c.words !== undefined).length;

  const showTip = (c: HeatCell) => (e: React.SyntheticEvent<HTMLElement>) => {
    const el = e.currentTarget;
    setTip({ text: tipText(c), x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop });
  };

  return (
    <section className={cn("flex flex-col", framed && "glass rounded-2xl p-4", className)}>
      <div className="mb-4 flex flex-wrap items-start gap-x-4 gap-y-2">
        <div>
          <h2 className="text-sm font-medium">Journal streak</h2>
          <p className="text-xs text-muted-foreground">Days you wrote, last {weekCount} weeks</p>
        </div>
        <div className="ml-auto flex items-baseline gap-4 text-xs text-muted-foreground">
          <span>
            <span className="font-mono text-2xl tabular-nums text-foreground">{streak.current}</span>{" "}
            {streak.current === 1 ? "day" : "days"}
          </span>
          <span>
            Longest <span className="font-mono tabular-nums text-foreground">{streak.longest}</span>
          </span>
        </div>
      </div>

      <div ref={gridArea} className="flex min-w-0 flex-1 items-center justify-center">
        <div className="relative" onMouseLeave={() => setTip(null)}>
          {/* Month labels over the first column of each month */}
          <div className="mb-1 ml-8 grid grid-flow-col gap-1" style={{ gridTemplateColumns: `repeat(${weeks.length}, 0.875rem)` }}>
            {weeks.map((w, i) => {
              const month = w[0]!.day.slice(5, 7);
              const show = i === 0 || month !== weeks[i - 1]![0]!.day.slice(5, 7);
              return (
                <span key={w[0]!.day} className="overflow-visible whitespace-nowrap font-mono text-[10px] text-muted-foreground">
                  {show ? MONTHS[Number(month) - 1] : ""}
                </span>
              );
            })}
          </div>
          <div className="flex gap-1">
            <div className="grid w-7 grid-rows-7 gap-1 font-mono text-[10px] leading-[0.875rem] text-muted-foreground" aria-hidden>
              <span>Mon</span>
              <span />
              <span>Wed</span>
              <span />
              <span>Fri</span>
              <span />
              <span />
            </div>
            <div
              className="grid grid-flow-col grid-rows-7 gap-1"
              role="group"
              aria-label={`${inRange} days logged in the last ${weekCount} weeks`}
            >
              {weeks.flat().map((c) => {
                const level = heatLevel(c.words);
                const base = "size-3.5 rounded-[3px]";
                if (c.future) return <span key={c.day} className={base} aria-hidden />;
                if (c.words === undefined) {
                  return (
                    <span
                      key={c.day}
                      className={cn(base, "bg-white/[0.05] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.04)]")}
                      onMouseEnter={showTip(c)}
                    />
                  );
                }
                return (
                  <button
                    key={c.day}
                    type="button"
                    aria-label={tipText(c)}
                    onClick={() => setOpenDay(c.day)}
                    onMouseEnter={showTip(c)}
                    onFocus={showTip(c)}
                    onBlur={() => setTip(null)}
                    className={cn(
                      base,
                      "outline-none transition-[scale] duration-(--dur-fast) ease-soft hover:scale-125 focus-visible:ring-1 focus-visible:ring-ring",
                      c.day === today && "ring-1 ring-white/40",
                    )}
                    style={cellStyle(level)}
                  />
                );
              })}
            </div>
          </div>
          {tip && (
            <div
              className="glass-overlay pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg px-2 py-1 text-xs"
              style={{ left: tip.x, top: tip.y - 4 }}
            >
              {tip.text}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="font-mono tabular-nums">{inRange}</span> logged
        <span className="ml-auto">Less</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={cn("size-2.5 rounded-[2px]", l === 0 && "bg-white/[0.05]")} style={cellStyle(l)} />
        ))}
        <span>More</span>
      </div>

      <JournalEntryModal day={openDay} onClose={() => setOpenDay(null)} />
    </section>
  );
}
