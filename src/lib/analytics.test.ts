import { Timestamp } from 'firebase/firestore';
import { monthTotals, summarize, summarizeStock } from './analytics';
import type { Account, SessionLog, StockMovement } from './schemas';

function ts(iso: string): Timestamp {
  return Timestamp.fromDate(new Date(iso));
}

const baseLog: SessionLog = {
  id: 'a',
  stationId: 'pool-1',
  stationType: 'pool',
  guestId: 'g1',
  guestName: 'Alex',
  startTime: ts('2026-05-24T14:00:00'),
  endTime: ts('2026-05-24T15:00:00'),
  durationSec: 3600,
  rateSnapshot: 100,
  sessionBill: 100,
  extras: 0,
  extrasItems: [],
  bill: 100,
  minApplied: false,
  payment: 'cash',
  remark: '',
  businessDate: '2026-05-24',
  businessMonth: '2026-05',
};

test('summarize: empty input', () => {
  const s = summarize([]);
  expect(s.totalRevenue).toBe(0);
  expect(s.totalSessions).toBe(0);
  expect(s.avgDurationSec).toBe(0);
  expect(s.topGuests).toEqual([]);
});

test('summarize: aggregates by type and payment', () => {
  const rows: SessionLog[] = [
    baseLog,
    { ...baseLog, id: 'b', stationId: 'board-2', stationType: 'board', bill: 80, payment: 'card' },
    { ...baseLog, id: 'c', stationId: 'ps4-1', stationType: 'ps4', bill: 150, payment: 'online' },
  ];
  const s = summarize(rows);
  expect(s.totalRevenue).toBe(330);
  expect(s.totalSessions).toBe(3);
  expect(s.byType.pool.revenue).toBe(100);
  expect(s.byType.board.revenue).toBe(80);
  expect(s.byType.ps4.revenue).toBe(150);
  expect(s.byPayment.cash.count).toBe(1);
  expect(s.byPayment.card.amount).toBe(80);
  expect(s.byPayment.online.amount).toBe(150);
});

test('summarize: top guests ranked by revenue', () => {
  const rows: SessionLog[] = [
    { ...baseLog, id: 'a', guestId: 'g1', guestName: 'Alex', bill: 100 },
    { ...baseLog, id: 'b', guestId: 'g1', guestName: 'Alex', bill: 200 },
    { ...baseLog, id: 'c', guestId: 'g2', guestName: 'Bo', bill: 250 },
  ];
  const s = summarize(rows);
  expect(s.topGuests[0]?.name).toBe('Alex');
  expect(s.topGuests[0]?.total).toBe(300);
  expect(s.topGuests[1]?.name).toBe('Bo');
});

test('summarize: mixed payment splits collected money into cash and online', () => {
  const rows: SessionLog[] = [
    { ...baseLog, id: 'm', payment: 'mixed', bill: 300, cashAmount: 200, onlineAmount: 100 },
  ];
  const s = summarize(rows);
  expect(s.byPayment.cash.amount).toBe(200);
  expect(s.byPayment.online.amount).toBe(100);
  expect(s.mixedCount).toBe(1);
  // A mixed bill isn't counted as a pure cash/online transaction.
  expect(s.byPayment.cash.count).toBe(0);
});

const baseMove: StockMovement = {
  id: 'm1',
  stockItemId: 'pepsi',
  name: 'Pepsi 500ml',
  type: 'sale',
  qty: 2,
  unitPrice: 40,
  amount: 80,
  source: 'standalone',
  businessDate: '2026-05-24',
  businessMonth: '2026-05',
  createdAt: ts('2026-05-24T14:00:00'),
};

test('summarizeStock: aggregates sales, ignores restocks, ranks sellers', () => {
  const moves: StockMovement[] = [
    baseMove,
    {
      ...baseMove,
      id: 'm2',
      stockItemId: 'lays',
      name: 'Lays',
      qty: 1,
      amount: 20,
      source: 'session',
    },
    { ...baseMove, id: 'm3', type: 'restock', qty: 50, amount: undefined, unitPrice: undefined },
  ];
  const s = summarizeStock(moves);
  expect(s.totalRevenue).toBe(100);
  expect(s.unitsSold).toBe(3);
  expect(s.bySource.standalone).toBe(80);
  expect(s.bySource.session).toBe(20);
  expect(s.byItem[0]?.name).toBe('Pepsi 500ml');
  expect(s.byItem[0]?.revenue).toBe(80);
});

test('summarize: large-table mode split is tallied', () => {
  const rows: SessionLog[] = [
    {
      ...baseLog,
      id: 'a',
      stationId: 'board-large-A',
      stationType: 'board',
      tableMode: 'split',
      bill: 80,
    },
    {
      ...baseLog,
      id: 'b',
      stationId: 'board-large-full',
      stationType: 'board',
      tableMode: 'full',
      bill: 160,
    },
  ];
  const s = summarize(rows);
  expect(s.largeTableSplit.split).toBe(80);
  expect(s.largeTableSplit.full).toBe(160);
});

const baseAccount: Account = {
  id: 'a',
  type: 'income',
  source: 'session',
  category: 'pool',
  amount: 100,
  payment: 'cash',
  remark: '',
  businessDate: '2026-05-24',
  businessMonth: '2026-05',
  createdAt: ts('2026-05-24T14:00:00'),
};

test('monthTotals: groups income vs expense, computes profit', () => {
  const accounts: Account[] = [
    baseAccount,
    { ...baseAccount, id: 'b', amount: 200 },
    { ...baseAccount, id: 'c', type: 'expense', source: 'manual', amount: 50, category: 'rent' },
    { ...baseAccount, id: 'd', businessMonth: '2026-04', amount: 80 },
  ];
  const totals = monthTotals(accounts);
  expect(totals).toHaveLength(2);
  expect(totals[0]?.month).toBe('2026-05');
  expect(totals[0]?.income).toBe(300);
  expect(totals[0]?.expense).toBe(50);
  expect(totals[0]?.profit).toBe(250);
  expect(totals[1]?.month).toBe('2026-04');
  expect(totals[1]?.profit).toBe(80);
});
