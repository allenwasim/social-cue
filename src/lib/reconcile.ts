import { round2 } from './billing';
import type { Account, ExtrasItem, SessionLog, StockMovement } from './schemas';

/** A snack that a bill charged for but the stock ledger never recorded. */
export interface MissingSnackSale {
  log: SessionLog;
  stockItemId: string;
  name: string;
  qty: number;
  unitPrice: number | undefined;
  amount: number;
}

export interface BooksReport {
  /** Pay-later bills still owed — real money, deliberately not yet income. */
  pending: SessionLog[];
  pendingTotal: number;
  /** Settled bills carrying money that never reached accounts. */
  missingLedger: SessionLog[];
  missingLedgerTotal: number;
  /** Free/comped bills with no income row — nothing to book, just noted. */
  zeroBills: SessionLog[];
  /** Income rows whose session log is gone — the ledger is over-counting. */
  orphanLedger: Account[];
  /** Snacks billed to a session but absent from the stock ledger. */
  missingSnackSales: MissingSnackSale[];
  checkedLogs: number;
  checkedAccounts: number;
}

/** Snack lines of a bill, totalled per stock item. */
function snacksByItem(
  items: ExtrasItem[],
): Map<string, { name: string; qty: number; amount: number; unitPrice: number | undefined }> {
  const byItem = new Map<
    string,
    { name: string; qty: number; amount: number; unitPrice: number | undefined }
  >();
  for (const item of items) {
    if (!item.stockItemId) continue;
    const acc = byItem.get(item.stockItemId);
    if (acc) {
      acc.qty += item.qty ?? 1;
      acc.amount = round2(acc.amount + item.amount);
    } else {
      byItem.set(item.stockItemId, {
        name: item.name,
        qty: item.qty ?? 1,
        amount: item.amount,
        unitPrice: item.unitPrice,
      });
    }
  }
  return byItem;
}

/**
 * Cross-checks the three books against each other for one date range:
 * session logs (what was billed), accounts (what was booked as income), and
 * stock movements (what left the shelf). Pure — the caller supplies the rows
 * and applies any repairs.
 */
export function reconcileBooks({
  logs,
  accounts,
  movements,
}: {
  logs: SessionLog[];
  accounts: Account[];
  movements: StockMovement[];
}): BooksReport {
  const ledgerByLog = new Set<string>();
  for (const a of accounts) {
    if (a.sessionLogId) ledgerByLog.add(a.sessionLogId);
  }
  const logIds = new Set(logs.map((l) => l.id));

  const pending = logs.filter((l) => l.pending === true);
  const unbooked = logs.filter((l) => !l.pending && !ledgerByLog.has(l.id));
  // A ₹0 bill has no income to book — reporting it as "the ledger is short"
  // would be false, and writing a zero income row achieves nothing.
  const missingLedger = unbooked.filter((l) => l.bill > 0);
  const zeroBills = unbooked.filter((l) => l.bill <= 0);

  // An income row pointing at a log that no longer exists — only meaningful
  // when the log itself would have been inside the checked range.
  const orphanLedger = accounts.filter(
    (a) => a.source === 'session' && a.sessionLogId != null && !logIds.has(a.sessionLogId),
  );

  // Sale movements already recorded, per (log, item).
  const soldByLogItem = new Map<string, number>();
  for (const m of movements) {
    if (m.type !== 'sale' || !m.sessionLogId) continue;
    const key = `${m.sessionLogId}:${m.stockItemId}`;
    soldByLogItem.set(key, (soldByLogItem.get(key) ?? 0) + m.qty);
  }

  const missingSnackSales: MissingSnackSale[] = [];
  for (const log of logs) {
    for (const [stockItemId, billed] of snacksByItem(log.extrasItems)) {
      const recorded = soldByLogItem.get(`${log.id}:${stockItemId}`) ?? 0;
      const shortfall = billed.qty - recorded;
      if (shortfall <= 0) continue;
      const unit = billed.unitPrice ?? round2(billed.amount / billed.qty);
      missingSnackSales.push({
        log,
        stockItemId,
        name: billed.name,
        qty: shortfall,
        unitPrice: billed.unitPrice,
        amount: round2(unit * shortfall),
      });
    }
  }

  return {
    pending,
    pendingTotal: round2(pending.reduce((acc, l) => acc + l.bill, 0)),
    missingLedger,
    missingLedgerTotal: round2(missingLedger.reduce((acc, l) => acc + l.bill, 0)),
    zeroBills,
    orphanLedger,
    missingSnackSales,
    checkedLogs: logs.length,
    checkedAccounts: accounts.length,
  };
}
