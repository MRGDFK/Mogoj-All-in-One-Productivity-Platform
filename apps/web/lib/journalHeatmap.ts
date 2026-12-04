import { shiftDay } from "./journalDay";

export interface HeatCell {
  day: string;
  /** Words written that day; undefined when nothing was logged. */
  words: number | undefined;
  future: boolean;
}

/** `weeks` Monday-start columns of 7 days, oldest first; the last column holds `today`. */
export function heatmapWeeks(today: string, words: Record<string, number>, weeks = 16): HeatCell[][] {
  const [y, m, d] = today.split("-").map(Number);
  const sinceMonday = (new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay() + 6) % 7;
  const first = shiftDay(today, -sinceMonday - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => {
      const day = shiftDay(first, w * 7 + i);
      return { day, words: Object.hasOwn(words, day) ? words[day] : undefined, future: day > today };
    }),
  );
}

/** 0 = no entry; 1–4 by words written (an entry with no words, e.g. a highlight only, is 1). */
export function heatLevel(words: number | undefined): 0 | 1 | 2 | 3 | 4 {
  if (words === undefined) return 0;
  if (words < 50) return 1;
  if (words < 150) return 2;
  if (words < 300) return 3;
  return 4;
}

/** Current run of consecutive logged days (alive until today ends) and the longest run. */
export function journalStreak(days: string[], today: string): { current: number; longest: number } {
  const set = new Set(days);
  let current = 0;
  for (let day = set.has(today) ? today : shiftDay(today, -1); set.has(day); day = shiftDay(day, -1)) current++;

  let longest = 0;
  let run = 0;
  let prev = "";
  for (const day of [...set].sort()) {
    run = prev && shiftDay(prev, 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = day;
  }
  return { current, longest };
}
