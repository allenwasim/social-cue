import { test, expect } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import { stockMovementSchema, type StockItem } from './schemas';
import { inventoryRows, stockLoss, stockProfit } from './stockReporting';
const sale = stockMovementSchema.parse({
  id: 'm',
  stockItemId: 'cola',
  name: 'Cola',
  type: 'sale',
  source: 'standalone',
  qty: 2,
  amount: 100,
  unitCost: 30,
  businessDate: '2026-10-28',
  businessMonth: '2026-10',
  createdAt: Timestamp.fromMillis(0),
});
test('historical profit uses saved purchase cost even after catalogue prices change', () => {
  expect(stockProfit([sale], new Map([['cola', 45]]))).toMatchObject({
    revenue: 100,
    expense: 60,
    profit: 40,
    unknownUnits: 0,
  });
});
test('legacy sales estimate from current cost and missing costs are not pure profit', () => {
  expect(stockProfit([{ ...sale, unitCost: undefined }], new Map([['cola', 40]]))).toMatchObject({
    expense: 80,
    profit: 20,
  });
  expect(stockProfit([{ ...sale, unitCost: undefined }], new Map())).toMatchObject({
    revenue: 100,
    profit: 0,
    unknownUnits: 2,
  });
});
test('an explicitly free purchase retains a zero cost snapshot', () => {
  expect(stockProfit([{ ...sale, unitCost: 0 }], new Map([['cola', 40]]))).toMatchObject({
    expense: 0,
    profit: 100,
  });
});

const item = (overrides: Partial<StockItem> & Pick<StockItem, 'id' | 'name'>): StockItem => ({
  price: 40,
  quantity: 10,
  order: 0,
  soldCount: 0,
  archived: false,
  createdAt: Timestamp.fromMillis(0),
  ...overrides,
});

test('inventory rows value stock at selling and purchase price, then total them', () => {
  const rows = inventoryRows([
    item({ id: 'cola', name: 'Cola', price: 40, cost: 25, quantity: 12, soldCount: 30 }),
    item({ id: 'chips', name: 'Chips', price: 20, quantity: 2, soldCount: 5 }),
    item({ id: 'tea', name: 'Tea', price: 15, cost: 4.5, quantity: 0 }),
  ]);

  expect(rows.map((r) => [r.Snack, r.Status])).toEqual([
    ['Cola', 'OK'],
    ['Chips', 'Low'],
    ['Tea', 'Out'],
    ['Total', ''],
  ]);
  expect(rows[0]).toMatchObject({ 'Stock value (₹)': 480, 'Cost value (₹)': 300 });
  // No purchase value: blank, not a zero cost.
  expect(rows[1]).toMatchObject({ 'Purchase value (₹)': '', 'Cost value (₹)': '' });
  expect(rows[3]).toMatchObject({
    'In stock': 14,
    'Stock value (₹)': 520,
    'Cost value (₹)': 300,
    'Units sold (all time)': 35,
  });
});

const loss = stockMovementSchema.parse({
  id: 'l',
  stockItemId: 'cola',
  name: 'Cola',
  type: 'loss',
  source: 'manual',
  qty: 3,
  delta: -3,
  unitCost: 25,
  amount: 75,
  businessDate: '2026-11-24',
  businessMonth: '2026-11',
  createdAt: Timestamp.fromMillis(0),
});

test('stock loss is valued at the purchase cost saved on the entry', () => {
  expect(stockLoss([loss, sale], new Map([['cola', 40]]))).toEqual({
    units: 3,
    value: 75,
    unknownUnits: 0,
  });
});

test('a loss without a saved cost uses the current purchase value, or counts units only', () => {
  const unsaved = { ...loss, unitCost: undefined, amount: undefined };
  expect(stockLoss([unsaved], new Map([['cola', 20]]))).toMatchObject({ value: 60 });
  expect(stockLoss([unsaved], new Map())).toEqual({ units: 3, value: 0, unknownUnits: 3 });
});

test('losses never count as sales revenue or profit', () => {
  expect(stockProfit([loss], new Map([['cola', 25]]))).toMatchObject({ revenue: 0, units: 0 });
});
