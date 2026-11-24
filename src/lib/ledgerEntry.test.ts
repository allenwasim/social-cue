import { expect, test } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import {
  ledgerEntryError,
  ledgerEntryFields,
  ledgerEntryInputOf,
  type LedgerEntryInput,
} from './ledgerEntry';
import { accountSchema } from './schemas';

const input: LedgerEntryInput = {
  type: 'expense',
  category: ' Electricity ',
  amount: 3800,
  payment: 'cash',
  cash: 0,
  description: ' KSEB bill ',
  remark: '',
  businessDate: '2026-11-20',
};

test('a cash expense stores trimmed text and its business month', () => {
  expect(ledgerEntryFields(input)).toEqual({
    type: 'expense',
    category: 'Electricity',
    amount: 3800,
    payment: 'cash',
    description: 'KSEB bill',
    remark: '',
    businessDate: '2026-11-20',
    businessMonth: '2026-11',
  });
});

test('only a mixed payment carries the cash and online split', () => {
  expect(ledgerEntryFields({ ...input, payment: 'mixed', cash: 1000 })).toMatchObject({
    cashAmount: 1000,
    onlineAmount: 2800,
  });
  expect(ledgerEntryFields({ ...input, cash: 1000 })).not.toHaveProperty('cashAmount');
});

test('an empty description is left out rather than stored blank', () => {
  expect(ledgerEntryFields({ ...input, description: '  ' })).not.toHaveProperty('description');
});

test('input is rejected without a category, a positive amount, a date or a valid split', () => {
  expect(ledgerEntryError(input)).toBeNull();
  expect(ledgerEntryError({ ...input, category: ' ' })).toMatch(/category/);
  expect(ledgerEntryError({ ...input, amount: 0 })).toMatch(/amount/);
  expect(ledgerEntryError({ ...input, businessDate: '' })).toMatch(/date/);
  expect(ledgerEntryError({ ...input, payment: 'mixed', cash: 5000 })).toMatch(/Cash/);
});

test('editing a stored row starts from every one of its fields', () => {
  const row = accountSchema.parse({
    id: 'a1',
    type: 'expense',
    source: 'manual',
    category: 'Rent',
    amount: 20000,
    payment: 'mixed',
    cashAmount: 5000,
    onlineAmount: 15000,
    description: 'November',
    remark: 'Paid late',
    businessDate: '2026-11-05',
    businessMonth: '2026-11',
    createdAt: Timestamp.fromMillis(0),
  });
  const restored = ledgerEntryInputOf(row);
  expect(restored).toEqual({
    type: 'expense',
    category: 'Rent',
    amount: 20000,
    payment: 'mixed',
    cash: 5000,
    description: 'November',
    remark: 'Paid late',
    businessDate: '2026-11-05',
  });
  expect(ledgerEntryFields(restored)).toMatchObject({ cashAmount: 5000, onlineAmount: 15000 });
});
