import { requireStation } from './stations';
import type { Pricing, StationType } from './schemas';

/** Minimum-charge threshold: sessions shorter than this are flat-billed. */
export const MIN_DURATION_SEC = 30 * 60;

/** Flat minimum charge as a fraction of the hourly rate. */
export const MIN_CHARGE_FACTOR = 0.6;

export function rateForStation(stationId: string, pricing: Pricing): number {
  const station = requireStation(stationId);
  // The full Board 1 has its own configured rate; fall back to 2× board for
  // older pricing docs that predate the dedicated full-table price.
  if (station.largeRole === 'full') {
    return pricing.boardFull ?? baseRate('board', pricing) * (station.rateMultiplier ?? 1);
  }
  const base = baseRate(station.type, pricing);
  return base * (station.rateMultiplier ?? 1);
}

export function baseRate(type: StationType, pricing: Pricing): number {
  return pricing[type];
}

export interface BillBreakdown {
  durationSec: number;
  sessionBill: number;
  extras: number;
  bill: number;
  minApplied: boolean;
}

/**
 * Computes the bill for a session. Sessions under {@link MIN_DURATION_SEC} are
 * charged a flat {@link MIN_CHARGE_FACTOR} × rate instead of pro-rated time.
 *
 * `rate` is per hour. `extras` is the total of ad-hoc items already summed by
 * the caller (drinks, snacks, etc.).
 */
export function calcBill(durationSec: number, rate: number, extras = 0): BillBreakdown {
  if (durationSec < 0) throw new Error(`durationSec must be non-negative, got ${durationSec}`);
  if (rate < 0) throw new Error(`rate must be non-negative, got ${rate}`);
  if (extras < 0) throw new Error(`extras must be non-negative, got ${extras}`);

  const proRated = (rate * durationSec) / 3600;
  const minApplied = durationSec > 0 && durationSec < MIN_DURATION_SEC;
  const sessionBill = minApplied ? rate * MIN_CHARGE_FACTOR : proRated;
  return {
    durationSec,
    sessionBill: round2(sessionBill),
    extras: round2(extras),
    bill: round2(sessionBill + extras),
    minApplied,
  };
}

export function sumExtras(items: { amount: number }[]): number {
  // Rounded because the sum is persisted (sessions.extras) — unrounded float
  // accumulation would let paise dust creep into stored bills.
  return round2(items.reduce((acc, i) => acc + i.amount, 0));
}

/** Total banked time-charge from completed legs of a moved session. */
export function priorLegsTotal(legs: { amount: number }[]): number {
  return round2(legs.reduce((acc, l) => acc + l.amount, 0));
}

/** Pro-rated charge for one leg, no minimum (a leg the guest passed through). */
export function legCharge(durationSec: number, rate: number): number {
  return round2((rate * Math.max(0, durationSec)) / 3600);
}

/**
 * Time charge for the leg being banked or finalised. The 30-minute minimum
 * only applies to the FIRST game of a session — once a guest has moved tables
 * (`hasPriorLegs`), every later table is billed at pure pro-rated time.
 */
export function legTimeCharge(
  durationSec: number,
  rate: number,
  hasPriorLegs: boolean,
): { sessionBill: number; minApplied: boolean } {
  if (hasPriorLegs) {
    return { sessionBill: legCharge(durationSec, rate), minApplied: false };
  }
  const b = calcBill(durationSec, rate);
  return { sessionBill: b.sessionBill, minApplied: b.minApplied };
}

/**
 * Billable seconds for a table: wall-clock since `startMs` minus any time the
 * session spent paused (Stop & bill → Continue). Clamped to ≥ 0.
 */
export function netElapsedSec(startMs: number, nowMs: number, pausedSec = 0): number {
  return Math.max(0, Math.floor((nowMs - startMs) / 1000) - Math.max(0, Math.floor(pausedSec)));
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = m.toString().padStart(2, '0');
  const ss = r.toString().padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function fmtCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
