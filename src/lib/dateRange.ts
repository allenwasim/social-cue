import {
  startOfDay,
  endOfDay,
  subDays,
  startOfMonth,
  endOfMonth,
  subMonths,
  format,
} from 'date-fns';
import { businessDayOf, businessMonth } from './businessDay';

export type RangePreset = 'today' | 'month' | 'previous-month' | '7d' | '30d' | 'custom';

export interface DateRange {
  preset: RangePreset;
  from: Date;
  to: Date;
}

/**
 * A preset range ending on `day`. Ranges filter on business dates, so the
 * default is the current *business* day: between midnight and the 6 AM
 * rollover, "Today" is still the night being played, not an empty new date.
 */
export function presetRange(
  preset: Exclude<RangePreset, 'custom'>,
  day: Date = businessDayOf(new Date()),
): DateRange {
  if (preset === 'month' || preset === 'previous-month') {
    const month = preset === 'month' ? day : subMonths(day, 1);
    return { preset, from: startOfMonth(month), to: endOfMonth(month) };
  }
  const to = endOfDay(day);
  const days = preset === 'today' ? 1 : preset === '7d' ? 7 : 30;
  const from = startOfDay(subDays(day, days - 1));
  return { preset, from, to };
}

export function customRange(from: Date, to: Date): DateRange {
  return { preset: 'custom', from: startOfDay(from), to: endOfDay(to) };
}

/** Business months (YYYY-MM) the range touches, oldest first. */
export function businessMonthsInRange(from: Date, to: Date): string[] {
  const start = businessMonth(from);
  const end = businessMonth(to);
  const months: string[] = [];
  const [sy, sm] = start.split('-').map((n) => Number.parseInt(n, 10));
  if (sy == null || sm == null) return [];
  let y = sy;
  let m = sm;
  while (true) {
    const ym = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
    months.push(ym);
    if (ym >= end) break;
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    if (months.length > 60) break;
  }
  return months;
}

export function rangeDateStrings(range: DateRange): { from: string; to: string } {
  return {
    from: format(range.from, 'yyyy-MM-dd'),
    to: format(range.to, 'yyyy-MM-dd'),
  };
}

export function inputDateValue(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function fromInputDate(s: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map((n) => Number.parseInt(n, 10));
  if (y == null || m == null || d == null) return null;
  return new Date(y, m - 1, d);
}
