import { requireStation } from './stations';
import type { ExtrasItem, Pricing, Session, StationType } from './schemas';

/** Flat minimum charge as a fraction of the hourly rate. */
export const MIN_CHARGE_FACTOR = 0.6;

/**
 * The moment pro-rated time overtakes the minimum: 60% of an hour = 36 min.
 * Kept exported for UI copy; the billing itself compares charges, not clocks.
 */
export const MIN_DURATION_SEC = MIN_CHARGE_FACTOR * 3600;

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
 * Computes the bill for a session. The time charge is the greater of pro-rated
 * time and the flat minimum ({@link MIN_CHARGE_FACTOR} × rate) — so the
 * minimum holds until pro-rated time naturally overtakes it at 36 minutes,
 * with no cliff where playing longer gets cheaper.
 *
 * `rate` is per hour. `extras` is the total of ad-hoc items already summed by
 * the caller (drinks, snacks, etc.).
 */
export function calcBill(durationSec: number, rate: number, extras = 0): BillBreakdown {
  if (durationSec < 0) throw new Error(`durationSec must be non-negative, got ${durationSec}`);
  if (rate < 0) throw new Error(`rate must be non-negative, got ${rate}`);
  if (extras < 0) throw new Error(`extras must be non-negative, got ${extras}`);

  const proRated = (rate * durationSec) / 3600;
  const minCharge = rate * MIN_CHARGE_FACTOR;
  const minApplied = durationSec > 0 && proRated < minCharge;
  const sessionBill = minApplied ? minCharge : proRated;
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
 * Billable seconds for a table: wall-clock since `startMs` minus any paused
 * time already banked on the session (legacy docs only — since July 2026 a
 * continued session bills straight through its stopped gap). Clamped to ≥ 0.
 */
export function netElapsedSec(startMs: number, nowMs: number, pausedSec = 0): number {
  return Math.max(0, Math.floor((nowMs - startMs) / 1000) - Math.max(0, Math.floor(pausedSec)));
}

/**
 * Whether this table's own play must NOT take the 60% minimum. The minimum
 * belongs to the party's first game, exactly once:
 *  - tables ADDED to a party never take it;
 *  - a table that MOVED here earlier (legs without wall-clock bounds) played
 *    its first game on the previous table, where the minimum already ruled;
 *  - a table that received a banked leg which itself carried the minimum
 *    (a short first table closed early) must not charge it twice.
 * A first table that merely received legs from closing ADDED tables keeps
 * its own minimum — those legs were never minimum-charged.
 */
export function skipMinimumFor(session: Session): boolean {
  if (session.groupPrimary === false) return true;
  return session.priorLegs.some((l) => l.minApplied === true || l.startMs == null);
}

/**
 * Collapses repeated snack rows for display: three Water rows become
 * "Water × 3" with the summed amount. Stock items group by their catalogue
 * id; ad-hoc charges group by name + unit amount so distinct prices stay
 * distinct lines. Display-only — stored rows are untouched.
 */
export function consolidateExtras(
  items: ExtrasItem[],
): { name: string; qty: number; amount: number }[] {
  const groups = new Map<string, { name: string; qty: number; amount: number }>();
  for (const item of items) {
    const unit = item.unitPrice ?? item.amount / (item.qty ?? 1);
    const key = item.stockItemId ?? `adhoc:${item.name}:${unit}`;
    const group = groups.get(key);
    if (group) {
      group.qty += item.qty ?? 1;
      group.amount = round2(group.amount + item.amount);
    } else {
      groups.set(key, { name: item.name, qty: item.qty ?? 1, amount: item.amount });
    }
  }
  return [...groups.values()];
}

export interface LiveCharge {
  /** What the guest owes on this table right now, extras included. */
  bill: number;
  minApplied: boolean;
}

/**
 * THE single source for "what does this table owe at this instant" — the
 * floor card, the session panel, and Stop & bill all read it so no two
 * screens can disagree. A stopped table returns its frozen bill; a running
 * one charges prior legs + its own time (at the session's snapshotted rate,
 * minimum only on the party's first game) + extras.
 */
export function liveSessionCharge(session: Session, nowMs: number): LiveCharge {
  if (session.status === 'stopped') {
    return { bill: session.bill, minApplied: session.minApplied };
  }
  const elapsed = netElapsedSec(session.startTime.toMillis(), nowMs, session.pausedSec ?? 0);
  const leg = legTimeCharge(elapsed, session.rateSnapshot, skipMinimumFor(session));
  return {
    bill: round2(priorLegsTotal(session.priorLegs) + leg.sessionBill + session.extras),
    minApplied: leg.minApplied,
  };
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
