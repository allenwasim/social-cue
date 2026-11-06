import { extraPersonCharge, pricedExtras } from './billing';
import {
  calcBill,
  consolidateExtras,
  liveSessionCharge,
  skipMinimumFor,
  fmtCurrency,
  fmtDuration,
  legCharge,
  MIN_DURATION_SEC,
  netElapsedSec,
  priorLegsTotal,
  rateForStation,
  round2,
  sumExtras,
} from './billing';
import type { Pricing } from './schemas';

const PRICING: Pricing = { ps4: 150, board: 80, pool: 100 };

test('legCharge pro-rates a moved leg with no minimum applied', () => {
  // 15 min at ₹100/hr → ₹25, even though it is under the 30-min threshold.
  expect(legCharge(15 * 60, 100)).toBe(25);
  expect(legCharge(3600, 80)).toBe(80);
  expect(legCharge(0, 100)).toBe(0);
});

test('priorLegsTotal sums banked legs', () => {
  expect(priorLegsTotal([])).toBe(0);
  expect(priorLegsTotal([{ amount: 25 }, { amount: 80 }, { amount: 12.5 }])).toBe(117.5);
});

test('moved session bill = banked legs + final leg + extras', () => {
  // Pool 20 min (banked ₹33.33) → Board 1 hour (₹80) + ₹50 extras.
  const banked = legCharge(20 * 60, 100);
  const finalLeg = calcBill(3600, 80, 50);
  const total = round2(priorLegsTotal([{ amount: banked }]) + finalLeg.bill);
  expect(banked).toBe(33.33);
  expect(total).toBe(163.33);
});

test('rateForStation: normal pool table', () => {
  expect(rateForStation('pool-1', PRICING)).toBe(100);
});

test('rateForStation: PS4 room', () => {
  expect(rateForStation('ps4-1', PRICING)).toBe(150);
});

test('rateForStation: normal board uses board rate', () => {
  expect(rateForStation('board-2', PRICING)).toBe(80);
});

test('rateForStation: the full large board is double the board rate', () => {
  expect(rateForStation('board-large-full', PRICING)).toBe(160);
});

test('rateForStation: each half of the large board is the normal board rate', () => {
  expect(rateForStation('board-large-A', PRICING)).toBe(80);
  expect(rateForStation('board-large-B', PRICING)).toBe(80);
});

test('rateForStation: a configured full-table rate overrides the 2× fallback', () => {
  const withFull: Pricing = { ...PRICING, boardFull: 200 };
  expect(rateForStation('board-large-full', withFull)).toBe(200);
  // Halves are unaffected by the full-table rate.
  expect(rateForStation('board-large-A', withFull)).toBe(80);
  // Without a configured rate it still falls back to 2× the board rate.
  expect(rateForStation('board-large-full', PRICING)).toBe(160);
});

test('rateForStation: a split half always matches the normal board tables', () => {
  for (const p of [PRICING, { ps4: 200, board: 120, pool: 90 }] satisfies Pricing[]) {
    expect(rateForStation('board-large-A', p)).toBe(rateForStation('board-2', p));
    expect(rateForStation('board-large-B', p)).toBe(rateForStation('board-3', p));
    expect(rateForStation('board-large-full', p)).toBe(rateForStation('board-2', p) * 2);
  }
});

test('rateForStation throws on unknown stations', () => {
  expect(() => rateForStation('not-a-station', PRICING)).toThrow(/Unknown station/);
});

test('calcBill: a 1-hour pool session at ₹100/hr is ₹100', () => {
  const b = calcBill(3600, 100);
  expect(b.bill).toBe(100);
  expect(b.minApplied).toBe(false);
});

test('calcBill: a 2-hour 30-minute session pro-rates correctly', () => {
  const b = calcBill(2.5 * 3600, 100);
  expect(b.bill).toBe(250);
});

test('calcBill: short sessions get the flat minimum (60% of rate)', () => {
  const b = calcBill(10 * 60, 100);
  expect(b.minApplied).toBe(true);
  expect(b.bill).toBe(60);
  expect(b.sessionBill).toBe(60);
});

test('calcBill: the minimum holds until pro-rated time overtakes it (36 min)', () => {
  // 31 minutes used to fall off a cliff to ₹51.67 — cheaper than a 29-minute
  // game. The minimum now floors the charge until it is genuinely earned.
  const at31 = calcBill(31 * 60, 100);
  expect(at31.minApplied).toBe(true);
  expect(at31.bill).toBe(60);

  const justUnder = calcBill(MIN_DURATION_SEC - 1, 100);
  expect(justUnder.minApplied).toBe(true);
  expect(justUnder.bill).toBe(60);
});

test('calcBill: at and past 36 min the time charge pro-rates', () => {
  const atBreakEven = calcBill(MIN_DURATION_SEC, 100);
  expect(atBreakEven.minApplied).toBe(false);
  expect(atBreakEven.bill).toBe(60);

  const at45 = calcBill(45 * 60, 100);
  expect(at45.minApplied).toBe(false);
  expect(at45.bill).toBe(75);
});

test('calcBill: zero-duration session is ₹0 and the minimum does NOT apply', () => {
  const b = calcBill(0, 100);
  expect(b.bill).toBe(0);
  expect(b.minApplied).toBe(false);
});

test('calcBill: extras are added on top of the session bill', () => {
  const b = calcBill(3600, 100, 75);
  expect(b.bill).toBe(175);
  expect(b.extras).toBe(75);
});

test('calcBill: extras still apply when the minimum is in effect', () => {
  const b = calcBill(10 * 60, 100, 40);
  expect(b.minApplied).toBe(true);
  expect(b.bill).toBe(100);
});

test('calcBill: rejects negative inputs', () => {
  expect(() => calcBill(-1, 100)).toThrow();
  expect(() => calcBill(0, -1)).toThrow();
  expect(() => calcBill(0, 0, -1)).toThrow();
});

test('calcBill: rounds to two decimals', () => {
  const b = calcBill(33, 100);
  expect(b.bill).toBe(60);
});

test('sumExtras adds amounts', () => {
  expect(sumExtras([{ amount: 50 }, { amount: 25 }, { amount: 10 }])).toBe(85);
  // persisted sum stays clean of float dust
  expect(sumExtras([{ amount: 10.1 }, { amount: 20.2 }])).toBe(30.3);
  expect(sumExtras([])).toBe(0);
});

test('fmtDuration < 1 hour shows MM:SS', () => {
  expect(fmtDuration(0)).toBe('00:00');
  expect(fmtDuration(59)).toBe('00:59');
  expect(fmtDuration(125)).toBe('02:05');
});

test('fmtDuration ≥ 1 hour shows H:MM:SS', () => {
  expect(fmtDuration(3600)).toBe('1:00:00');
  expect(fmtDuration(3661)).toBe('1:01:01');
});

test('fmtCurrency formats as INR', () => {
  expect(fmtCurrency(100)).toMatch(/100/);
  expect(fmtCurrency(100)).toMatch(/₹/);
});

test('netElapsedSec subtracts paused time and never goes negative', () => {
  const start = 1_000_000;
  // 1 hour wall-clock, no pause → 3600s.
  expect(netElapsedSec(start, start + 3600_000)).toBe(3600);
  // 1 hour wall-clock minus 10 min paused → 3000s.
  expect(netElapsedSec(start, start + 3600_000, 600)).toBe(3000);
  // Paused longer than elapsed clamps to 0 (can't bill negative time).
  expect(netElapsedSec(start, start + 60_000, 600)).toBe(0);
  // A clock skew where now < start also clamps to 0.
  expect(netElapsedSec(start, start - 5_000)).toBe(0);
});

import { Timestamp } from 'firebase/firestore';
import type { Session } from './schemas';

function makeSession(overrides: Partial<Session>): Session {
  return {
    stationId: 'board-2',
    stationType: 'board',
    guestId: 'g',
    guestName: 'Asha',
    startTime: Timestamp.fromMillis(0),
    status: 'active',
    rateSnapshot: 100,
    totalSec: 0,
    sessionBill: 0,
    extras: 0,
    extrasItems: [],
    bill: 0,
    minApplied: false,
    pausedSec: 0,
    priorLegs: [],
    ...overrides,
  };
}

test('liveSessionCharge matches calcBill for a plain running table', () => {
  const oneHourMs = 3600 * 1000;
  const s = makeSession({ extras: 40 });
  expect(liveSessionCharge(s, oneHourMs)).toEqual({ bill: 140, minApplied: false });
  // short session → minimum, same as calcBill
  expect(liveSessionCharge(makeSession({}), 10 * 60 * 1000)).toEqual({
    bill: 60,
    minApplied: true,
  });
});

test('liveSessionCharge skips the minimum for moved and added tables', () => {
  const tenMinMs = 10 * 60 * 1000;
  const moved = makeSession({
    priorLegs: [{ stationId: 'pool-1', stationType: 'pool', durationSec: 3600, amount: 100 }],
  });
  // 100 banked + 10 min pro-rated (16.67), no second minimum
  expect(liveSessionCharge(moved, tenMinMs).bill).toBe(116.67);
  expect(liveSessionCharge(moved, tenMinMs).minApplied).toBe(false);

  const added = makeSession({ groupId: 'grp', groupPrimary: false });
  expect(liveSessionCharge(added, tenMinMs)).toEqual({ bill: 16.67, minApplied: false });
});

test('liveSessionCharge returns the frozen bill for a stopped table', () => {
  const stopped = makeSession({ status: 'stopped', bill: 250, minApplied: true });
  // even hours later, the frozen figure holds
  expect(liveSessionCharge(stopped, 10 * 3600 * 1000)).toEqual({ bill: 250, minApplied: true });
});

test('the first table keeps its minimum after an added table was closed onto it', () => {
  // Pool (added, no minimum) was closed onto the primary board — its banked
  // leg has wall-clock bounds and no minApplied. The board's own short game
  // must still charge the minimum. This was the pay-later bug.
  const primary = makeSession({
    groupId: 'grp',
    groupPrimary: true,
    priorLegs: [
      {
        stationId: 'pool-1',
        stationType: 'pool',
        durationSec: 1800,
        amount: 50,
        startMs: 0,
        endMs: 1800_000,
      },
    ],
  });
  expect(skipMinimumFor(primary)).toBe(false);
  // 10 min own play at ₹100/hr → ₹60 minimum + ₹50 banked leg
  expect(liveSessionCharge(primary, 10 * 60 * 1000)).toEqual({ bill: 110, minApplied: true });
});

test('the minimum is never charged twice when the short first table closed early', () => {
  // The primary itself was closed (its leg carried the minimum); the
  // receiving added table must not add a second minimum on its own play.
  const receiving = makeSession({
    groupId: 'grp',
    groupPrimary: false,
    priorLegs: [
      {
        stationId: 'board-2',
        stationType: 'board',
        durationSec: 600,
        amount: 60,
        startMs: 0,
        endMs: 600_000,
        minApplied: true,
      },
    ],
  });
  expect(skipMinimumFor(receiving)).toBe(true);
});

test('moved sessions still never take a second minimum', () => {
  const movedHere = makeSession({
    priorLegs: [{ stationId: 'pool-1', stationType: 'pool', durationSec: 7200, amount: 200 }],
  });
  // legs from moves carry no wall-clock bounds — first game was elsewhere
  expect(skipMinimumFor(movedHere)).toBe(true);
});

test('consolidateExtras folds repeated snacks into one line', () => {
  const water = (id: string) => ({
    id,
    name: 'Water',
    amount: 20,
    stockItemId: 'water',
    qty: 1,
    unitPrice: 20,
  });
  expect(
    consolidateExtras([water('a'), water('b'), { id: 'c', name: 'Nachos', amount: 120 }]),
  ).toEqual([
    { name: 'Water', qty: 2, amount: 40 },
    { name: 'Nachos', qty: 1, amount: 120 },
  ]);
  // ad-hoc charges with the same name but different prices stay separate
  expect(
    consolidateExtras([
      { id: 'x', name: 'Tip', amount: 10 },
      { id: 'y', name: 'Tip', amount: 20 },
    ]),
  ).toHaveLength(2);
});

test('extra people have a one-hour minimum and proportionate later time', () => {
  expect(extraPersonCharge(600)).toBe(50);
  expect(extraPersonCharge(3600)).toBe(50);
  expect(extraPersonCharge(5400)).toBe(75);
  expect(extraPersonCharge(7200)).toBe(100);
});
test('extra person time excludes pauses and starts when added', () => {
  const s = makeSession({
    pausedSec: 1800,
    extras: 50,
    extrasItems: [{ id: 'person', name: 'Extra person', amount: 50, personStartSec: 1800 }],
  });
  expect(pricedExtras(s, 9000_000)[0]?.amount).toBe(75);
  expect(liveSessionCharge(s, 9000_000).bill).toBe(275);
});

test('closing a parallel table does not add attendance time to an extra person', () => {
  const s = makeSession({
    extras: 50,
    extrasItems: [{ id: 'person', name: 'Extra person', amount: 50, personStartSec: 0 }],
    priorLegs: [
      {
        stationId: 'pool-1',
        stationType: 'pool',
        durationSec: 3600,
        amount: 100,
        startMs: 0,
        endMs: 3600_000,
      },
    ],
  });
  expect(pricedExtras(s, 3600_000)[0]?.amount).toBe(50);
});

import { carriedCharges } from './billing';
import { sessionLogSchema, type SessionLog } from './schemas';

function makeLog(overrides: Partial<SessionLog>): SessionLog {
  return sessionLogSchema.parse({
    id: 'log-1',
    stationId: 'pool-1',
    stationType: 'pool',
    guestId: 'g',
    guestName: 'Asha',
    startTime: Timestamp.fromMillis(0),
    endTime: Timestamp.fromMillis(3600_000),
    durationSec: 3600,
    rateSnapshot: 100,
    sessionBill: 100,
    extras: 40,
    extrasItems: [
      {
        id: 'cola',
        name: 'Cola',
        amount: 40,
        stockItemId: 'stock-cola',
        qty: 1,
        unitPrice: 40,
        unitCost: 25,
      },
    ],
    bill: 140,
    minApplied: false,
    pending: true,
    businessDate: '2026-10-28',
    businessMonth: '2026-10',
    ...overrides,
  });
}

test('carriedCharges banks a single-table visit as a passed-through leg', () => {
  const carried = carriedCharges(makeLog({}));
  expect(carried.priorLegs).toEqual([
    { stationId: 'pool-1', stationType: 'pool', durationSec: 3600, amount: 100 },
  ]);
  // The sale was recorded at checkout — the carried snack must not record it again.
  expect(carried.extrasItems).toEqual([
    { id: 'cola', name: 'Cola', amount: 40, qty: 1, unitPrice: 40 },
  ]);
  expect(carried.extras).toBe(40);
  // The continued table is not charged the minimum a second time.
  expect(skipMinimumFor(makeSession({ priorLegs: carried.priorLegs }))).toBe(true);
});

test('carriedCharges drops wall-clock bounds and extra-person offsets', () => {
  const carried = carriedCharges(
    makeLog({
      sessionBill: 150,
      extras: 50,
      extrasItems: [{ id: 'p', name: 'Extra person', amount: 50, personStartSec: 600 }],
      bill: 200,
      legs: [
        {
          stationId: 'pool-1',
          stationType: 'pool',
          durationSec: 3600,
          amount: 100,
          startMs: 0,
          endMs: 3600_000,
        },
        {
          stationId: 'board-2',
          stationType: 'board',
          durationSec: 1800,
          amount: 50,
          startMs: 3600_000,
          endMs: 5400_000,
        },
      ],
    }),
  );
  expect(carried.priorLegs.every((l) => l.startMs == null && l.endMs == null)).toBe(true);
  expect(carried.extrasItems[0]).not.toHaveProperty('personStartSec');
  // A carried extra person keeps its final charge however long the new table runs.
  const session = makeSession({ extras: carried.extras, extrasItems: carried.extrasItems });
  expect(pricedExtras(session, 7200_000)[0]?.amount).toBe(50);
});

test('carriedCharges always adds up to the bill that was owed', () => {
  const raised = carriedCharges(makeLog({ bill: 160 }));
  expect(raised.priorLegs[0]?.amount).toBe(120);
  expect(priorLegsTotal(raised.priorLegs) + raised.extras).toBe(160);

  const discounted = carriedCharges(makeLog({ bill: 110 }));
  expect(discounted.priorLegs[0]?.amount).toBe(70);
  expect(priorLegsTotal(discounted.priorLegs) + discounted.extras).toBe(110);
});

test('carriedCharges carries a discount deeper than the table charge as one line', () => {
  const carried = carriedCharges(makeLog({ bill: 30 }));
  expect(carried.priorLegs[0]).toMatchObject({ durationSec: 3600, amount: 0 });
  expect(carried.extrasItems).toEqual([{ id: 'carried-log-1', name: 'Earlier visit', amount: 30 }]);
  expect(carried.extras).toBe(30);
});
