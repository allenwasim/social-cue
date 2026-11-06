import { test, expect } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import { filterAccounts } from './accountFilters';
import { accountSchema, sessionLogSchema } from './schemas';
const now = Timestamp.fromMillis(0);
const account = accountSchema.parse({
  id: 'a',
  source: 'session',
  type: 'income',
  category: 'board',
  amount: 200,
  payment: 'mixed',
  cashAmount: 80,
  onlineAmount: 120,
  sessionLogId: 's',
  businessDate: '2026-10-28',
  businessMonth: '2026-10',
  createdAt: now,
});
const log = sessionLogSchema.parse({
  id: 's',
  stationId: 'board-2',
  stationType: 'board',
  guestId: 'g',
  guestName: 'Guest',
  startTime: now,
  endTime: now,
  durationSec: 3600,
  rateSnapshot: 100,
  sessionBill: 100,
  extras: 100,
  extrasItems: [
    { id: 'snack', name: 'Cola', amount: 50, stockItemId: 'cola' },
    { id: 'person', name: 'Extra person', amount: 50 },
  ],
  bill: 200,
  minApplied: false,
  payment: 'mixed',
  businessDate: '2026-10-28',
  businessMonth: '2026-10',
});
test('session-only excludes stock and retains non-stock extra people charges', () => {
  expect(filterAccounts([account], [log], 'session')[0]).toMatchObject({
    amount: 150,
    cashAmount: 60,
    onlineAmount: 90,
  });
});
test('stock combines counter and session sales without counting the whole session twice', () => {
  const counter = { ...account, id: 'counter', source: 'stock' as const, amount: 30 };
  const stocks = filterAccounts([account, counter], [log], 'stock');
  expect(stocks.map((r) => r.amount)).toEqual([50, 30]);
  expect(stocks[0]).toMatchObject({ cashAmount: 20, onlineAmount: 30 });
  expect(
    filterAccounts([account, counter], [log], 'all').reduce((sum, r) => sum + r.amount, 0),
  ).toBe(230);
});
test('a discounted bill never creates negative session revenue', () => {
  expect(filterAccounts([{ ...account, amount: 20 }], [log], 'session')[0]?.amount).toBe(0);
  expect(filterAccounts([{ ...account, amount: 20 }], [log], 'stock')[0]?.amount).toBe(20);
});
