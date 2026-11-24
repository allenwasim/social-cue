import { round2 } from './billing';
import type { Account, AccountType, PaymentMethod } from './schemas';

/** What the manual ledger form collects, before validation. */
export interface LedgerEntryInput {
  type: AccountType;
  category: string;
  amount: number;
  payment: PaymentMethod | '';
  /** Cash part of a mixed payment; the rest is online. */
  cash: number;
  description: string;
  remark: string;
  /** `yyyy-MM-dd`. */
  businessDate: string;
}

/** The stored fields of a manual accounts row (no source, id or timestamp). */
export interface LedgerEntryFields {
  type: AccountType;
  category: string;
  amount: number;
  payment?: PaymentMethod;
  cashAmount?: number;
  onlineAmount?: number;
  description?: string;
  remark: string;
  businessDate: string;
  businessMonth: string;
}

/** Optional fields a manual row may carry; an edit clears the ones left out. */
export const OPTIONAL_LEDGER_FIELDS = [
  'payment',
  'cashAmount',
  'onlineAmount',
  'description',
] as const satisfies readonly (keyof LedgerEntryFields)[];

/** Why the input can't be saved, or null when it can. */
export function ledgerEntryError(input: LedgerEntryInput): string | null {
  if (!input.category.trim()) return 'Enter a category.';
  if (!Number.isFinite(input.amount) || input.amount <= 0) return 'Enter a positive amount.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.businessDate)) return 'Choose an entry date.';
  if (
    input.payment === 'mixed' &&
    (!Number.isFinite(input.cash) || input.cash < 0 || input.cash > input.amount)
  ) {
    return 'Cash must be between 0 and the amount.';
  }
  return null;
}

/** The fields to store for valid input; only a mixed payment carries the split. */
export function ledgerEntryFields(input: LedgerEntryInput): LedgerEntryFields {
  const description = input.description.trim();
  return {
    type: input.type,
    category: input.category.trim(),
    amount: input.amount,
    ...(input.payment ? { payment: input.payment } : {}),
    ...(input.payment === 'mixed'
      ? { cashAmount: round2(input.cash), onlineAmount: round2(input.amount - input.cash) }
      : {}),
    ...(description ? { description } : {}),
    remark: input.remark.trim(),
    businessDate: input.businessDate,
    businessMonth: input.businessDate.slice(0, 7),
  };
}

/** Form input that reproduces a stored row, for editing it. */
export function ledgerEntryInputOf(row: Account): LedgerEntryInput {
  return {
    type: row.type,
    category: row.category,
    amount: row.amount,
    payment: row.payment ?? '',
    cash: row.cashAmount ?? 0,
    description: row.description ?? '',
    remark: row.remark,
    businessDate: row.businessDate,
  };
}
