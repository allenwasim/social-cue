import { Timestamp } from 'firebase/firestore';
import { reconcileBooks } from './reconcile';
import {
  accountSchema,
  type Account,
  type ExtrasItem,
  type SessionLog,
  type StockMovement,
} from './schemas';

function makeLog(overrides: Partial<SessionLog> & Pick<SessionLog, 'id'>): SessionLog {
  return {
    stationId: 'board-2',
    stationType: 'board',
    guestId: 'g',
    guestName: 'Asha',
    startTime: Timestamp.fromMillis(0),
    endTime: Timestamp.fromMillis(3600_000),
    durationSec: 3600,
    rateSnapshot: 100,
    sessionBill: 100,
    extras: 0,
    extrasItems: [],
    bill: 100,
    minApplied: false,
    payment: 'cash',
    remark: '',
    businessDate: '2026-07-14',
    businessMonth: '2026-07',
    ...overrides,
  };
}

function makeAccount(overrides: Partial<Account> & Pick<Account, 'id'>): Account {
  return {
    type: 'income',
    source: 'session',
    category: 'board',
    amount: 100,
    remark: '',
    businessDate: '2026-07-14',
    businessMonth: '2026-07',
    createdAt: Timestamp.fromMillis(0),
    ...overrides,
  };
}

function snack(id: string, stockItemId: string, qty: number, amount: number): ExtrasItem {
  return { id, name: 'Water', amount, stockItemId, qty, unitPrice: amount / qty };
}

function saleMovement(logId: string, stockItemId: string, qty: number): StockMovement {
  return {
    id: `mv-${logId}-${stockItemId}`,
    stockItemId,
    name: 'Water',
    type: 'sale',
    qty,
    source: 'session',
    sessionLogId: logId,
    businessDate: '2026-07-14',
    businessMonth: '2026-07',
    createdAt: Timestamp.fromMillis(0),
  };
}

test('a settled bill with its income row is clean', () => {
  const report = reconcileBooks({
    logs: [makeLog({ id: 'l1' })],
    accounts: [makeAccount({ id: 'a1', sessionLogId: 'l1' })],
    movements: [],
  });
  expect(report.missingLedger).toHaveLength(0);
  expect(report.pending).toHaveLength(0);
  expect(report.orphanLedger).toHaveLength(0);
});

test('pay-later bills are reported as owed, not as missing ledger rows', () => {
  const report = reconcileBooks({
    logs: [makeLog({ id: 'l1', pending: true, payment: undefined, bill: 250 })],
    accounts: [],
    movements: [],
  });
  expect(report.pending).toHaveLength(1);
  expect(report.pendingTotal).toBe(250);
  expect(report.missingLedger).toHaveLength(0);
});

test('a settled bill with no income row is flagged with its amount', () => {
  const report = reconcileBooks({
    logs: [makeLog({ id: 'l1', bill: 180 }), makeLog({ id: 'l2', bill: 120 })],
    accounts: [makeAccount({ id: 'a2', sessionLogId: 'l2' })],
    movements: [],
  });
  expect(report.missingLedger.map((l) => l.id)).toEqual(['l1']);
  expect(report.missingLedgerTotal).toBe(180);
});

test('a comped ₹0 bill is never reported as money missing from the ledger', () => {
  const report = reconcileBooks({
    logs: [makeLog({ id: 'l1', bill: 0, sessionBill: 0 }), makeLog({ id: 'l2', bill: 150 })],
    accounts: [],
    movements: [],
  });
  // only the bill that actually carries money is worth booking
  expect(report.missingLedger.map((l) => l.id)).toEqual(['l2']);
  expect(report.missingLedgerTotal).toBe(150);
  expect(report.zeroBills.map((l) => l.id)).toEqual(['l1']);
});

test('an income row whose bill is gone is flagged as an orphan', () => {
  const report = reconcileBooks({
    logs: [],
    accounts: [makeAccount({ id: 'a1', sessionLogId: 'ghost' })],
    movements: [],
  });
  expect(report.orphanLedger.map((a) => a.id)).toEqual(['a1']);
});

test('billed snacks missing from the stock ledger are found with the shortfall', () => {
  const report = reconcileBooks({
    logs: [
      makeLog({
        id: 'l1',
        extrasItems: [snack('e1', 'water', 1, 20), snack('e2', 'water', 2, 40)],
        extras: 60,
        bill: 160,
      }),
    ],
    accounts: [makeAccount({ id: 'a1', sessionLogId: 'l1' })],
    // only one of the three units reached the ledger
    movements: [saleMovement('l1', 'water', 1)],
  });
  expect(report.missingSnackSales).toHaveLength(1);
  expect(report.missingSnackSales[0]).toMatchObject({ stockItemId: 'water', qty: 2, amount: 40 });
});

test('fully recorded snacks raise nothing', () => {
  const report = reconcileBooks({
    logs: [makeLog({ id: 'l1', extrasItems: [snack('e1', 'water', 2, 40)], extras: 40 })],
    accounts: [makeAccount({ id: 'a1', sessionLogId: 'l1' })],
    movements: [saleMovement('l1', 'water', 2)],
  });
  expect(report.missingSnackSales).toHaveLength(0);
});

test('ad-hoc extras without a stock item are never treated as stock sales', () => {
  const report = reconcileBooks({
    logs: [makeLog({ id: 'l1', extrasItems: [{ id: 'e1', name: 'Tip', amount: 50 }], extras: 50 })],
    accounts: [makeAccount({ id: 'a1', sessionLogId: 'l1' })],
    movements: [],
  });
  expect(report.missingSnackSales).toHaveLength(0);
});

test('a ₹0 income row parses instead of vanishing from the ledger', () => {
  // Comped sessions write a zero income row; rejecting it on read made those
  // rows invisible AND made the books check call them missing.
  const parsed = accountSchema.safeParse({
    id: 'a0',
    type: 'income',
    source: 'session',
    category: 'board',
    amount: 0,
    remark: '',
    businessDate: '2026-07-24',
    businessMonth: '2026-07',
    createdAt: Timestamp.fromMillis(0),
  });
  expect(parsed.success).toBe(true);
});
