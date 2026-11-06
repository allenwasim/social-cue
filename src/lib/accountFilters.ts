import { round2 } from './billing';
import type { Account, SessionLog } from './schemas';
export type AccountFilter = 'all' | 'income' | 'expense' | 'session' | 'stock';
export type LedgerRow = Account & { readonly?: boolean };
function matchesAccountFilter(row: Account, filter: AccountFilter): boolean {
  return (
    filter === 'all' ||
    (filter === 'income' || filter === 'expense'
      ? row.type === filter
      : row.source === filter && row.type === 'income')
  );
}
export function filterAccounts(
  rows: Account[],
  logs: SessionLog[],
  filter: AccountFilter,
): LedgerRow[] {
  const stockByLog = new Map(
    logs.map((log) => [
      log.id,
      log.extrasItems
        .filter((item) => item.stockItemId)
        .reduce((sum, item) => sum + item.amount, 0),
    ]),
  );
  if (filter !== 'session' && filter !== 'stock')
    return rows.filter((r) => matchesAccountFilter(r, filter));
  return rows.flatMap((row): LedgerRow[] => {
    if (row.type !== 'income') return [];
    if (row.source === 'stock') return filter === 'stock' ? [row] : [];
    if (row.source !== 'session') return [];
    const stock = Math.min(row.amount, stockByLog.get(row.sessionLogId ?? '') ?? 0);
    const amount = round2(filter === 'stock' ? stock : row.amount - stock);
    if (filter === 'stock' && amount === 0) return [];
    const ratio = row.amount > 0 ? amount / row.amount : 0;
    return [
      {
        ...row,
        amount,
        category: filter === 'stock' ? 'Session stock' : row.category,
        cashAmount: round2((row.cashAmount ?? 0) * ratio),
        onlineAmount: round2((row.onlineAmount ?? 0) * ratio),
        readonly: true,
      },
    ];
  });
}
