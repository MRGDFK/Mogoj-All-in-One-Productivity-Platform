import { localDayKey } from "./calendarGrid";

/** Hours before this still belong to the previous journal day (writing at 1 AM is "tonight"). */
const CUTOFF_HOUR = 4;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The viewer's local date with a 4 AM cutoff, as "YYYY-MM-DD". */
export function getJournalDay(now: Date): string {
  const back = now.getHours() < CUTOFF_HOUR ? 1 : 0;
  return localDayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back));
}

/** "2026-12-04" → "4 Dec 2026". */
export function formatJournalTitle(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m! - 1]} ${y}`;
}

/** Moves a "YYYY-MM-DD" key by whole days (UTC arithmetic, so DST can't skip a day). */
export function shiftDay(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

export function greetingFor(hour: number): string {
  if (hour >= 5 && hour <= 11) return "Good morning";
  if (hour >= 12 && hour <= 16) return "Good afternoon";
  if (hour >= 17 && hour <= 20) return "Good evening";
  return "Good night";
}

/** A route param as a real "YYYY-MM-DD" day, or null (e.g. /logbook/2026-02-30). */
export function parseJournalDay(raw: string | undefined): string | null {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const d = new Date(`${raw}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === raw ? raw : null;
}
