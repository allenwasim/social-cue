import { round2 } from './billing';
import type { PaymentMethod } from './schemas';

/** How a single bill was settled across methods. */
export interface PaymentSplit {
  cash: number;
  card: number;
  online: number;
}

export interface PaymentSplitInput {
  payment: PaymentMethod;
  amount: number;
  cashAmount?: number | undefined;
  onlineAmount?: number | undefined;
}

/**
 * Routes a paid amount into cash / card / online buckets. Pure methods send the
 * whole amount to their bucket; `mixed` uses the stored `cashAmount` /
 * `onlineAmount` (filling the missing half so the parts always sum to `amount`).
 * This is the single source of truth for "cash collected" across the app.
 */
export function paymentSplit({
  payment,
  amount,
  cashAmount,
  onlineAmount,
}: PaymentSplitInput): PaymentSplit {
  const zero: PaymentSplit = { cash: 0, card: 0, online: 0 };
  switch (payment) {
    case 'cash':
      return { ...zero, cash: amount };
    case 'card':
      return { ...zero, online: amount };
    case 'online':
      return { ...zero, online: amount };
    case 'mixed': {
      const cash = clampNonNeg(
        cashAmount ?? (onlineAmount != null ? amount - onlineAmount : amount),
      );
      const online = clampNonNeg(onlineAmount ?? amount - cash);
      return { ...zero, cash: round2(cash), online: round2(online) };
    }
  }
}

function clampNonNeg(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function labelPayment(p: PaymentMethod): string {
  switch (p) {
    case 'cash':
      return 'Cash';
    case 'card':
      return 'Online';
    case 'online':
      return 'Online';
    case 'mixed':
      return 'Mixed';
  }
}
