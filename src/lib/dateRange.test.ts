import { test, expect, vi } from 'vitest';
import { presetRange, rangeDateStrings } from './dateRange';
test('calendar month presets handle leap years and January rollover', () => {
  expect(rangeDateStrings(presetRange('month', new Date(2024, 1, 15)))).toEqual({
    from: '2024-02-01',
    to: '2024-02-29',
  });
  expect(rangeDateStrings(presetRange('previous-month', new Date(2026, 0, 15)))).toEqual({
    from: '2025-12-01',
    to: '2025-12-31',
  });
});

test('presets default to the business day, which runs until 6 AM', () => {
  vi.useFakeTimers();
  try {
    // 1:30 AM still belongs to the night that started on the 28th.
    vi.setSystemTime(new Date(2026, 9, 29, 1, 30));
    expect(rangeDateStrings(presetRange('today'))).toEqual({
      from: '2026-10-28',
      to: '2026-10-28',
    });
    vi.setSystemTime(new Date(2026, 9, 29, 6, 0));
    expect(rangeDateStrings(presetRange('today'))).toEqual({
      from: '2026-10-29',
      to: '2026-10-29',
    });
    // Early on the 1st, "This month" is still the month whose night it is.
    vi.setSystemTime(new Date(2026, 10, 1, 2, 0));
    expect(rangeDateStrings(presetRange('month'))).toEqual({
      from: '2026-10-01',
      to: '2026-10-31',
    });
  } finally {
    vi.useRealTimers();
  }
});

test('an explicit day is taken as a calendar date (the month picker passes midnight)', () => {
  expect(rangeDateStrings(presetRange('month', new Date(2026, 10, 1)))).toEqual({
    from: '2026-11-01',
    to: '2026-11-30',
  });
});
