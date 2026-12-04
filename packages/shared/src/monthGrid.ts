// Month grid for the date pickers (web popover, mobile sheet): Sunday-first, whole weeks only.
// Works on "yyyy-MM-dd" day keys, the same keys due dates are read by (their UTC day).

const pad = (n: number) => String(n).padStart(2, "0");

export interface MonthCell {
  key: string;
  day: number;
  inMonth: boolean;
}

/** Cells for `month` (0-based) of `year`, padded with neighbouring days to whole Sunday-first weeks. */
export function monthGrid(year: number, month: number): MonthCell[] {
  const lead = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => {
    const d = new Date(Date.UTC(year, month, 1 - lead + i));
    return {
      key: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
      day: d.getUTCDate(),
      inMonth: d.getUTCMonth() === month,
    };
  });
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(Date.UTC(year, month + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}
