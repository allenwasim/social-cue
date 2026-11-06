import { round2 } from './billing';
import { paymentSplit } from './payments';
import type { Account, AccountSource, SessionLog, StationType, StockMovement } from './schemas';

export interface AnalyticsSummary {
  totalSessions: number;
  totalRevenue: number;
  avgDurationSec: number;

  byType: Record<StationType, { sessions: number; revenue: number; avgDurationSec: number }>;
  byHour: number[]; // 24 buckets, revenue per starting hour
  byWeekday: number[]; // 7 buckets, Sun..Sat, revenue
  topGuests: { name: string; total: number; count: number }[];
  largeTableSplit: { split: number; full: number };
}

export function summarize(rows: SessionLog[]): AnalyticsSummary {
  const byType: AnalyticsSummary['byType'] = {
    ps4: { sessions: 0, revenue: 0, avgDurationSec: 0 },
    board: { sessions: 0, revenue: 0, avgDurationSec: 0 },
    pool: { sessions: 0, revenue: 0, avgDurationSec: 0 },
  };
  const byHour = new Array<number>(24).fill(0);
  const byWeekday = new Array<number>(7).fill(0);
  const guestAcc = new Map<string, { name: string; total: number; count: number }>();
  const largeTableSplit = { split: 0, full: 0 };

  let totalDuration = 0;

  for (const r of rows) {
    const type = r.stationType;
    byType[type].sessions += 1;
    byType[type].revenue += r.bill;
    byType[type].avgDurationSec += r.durationSec;

    const start = r.startTime.toDate();
    byHour[start.getHours()] = (byHour[start.getHours()] ?? 0) + r.bill;
    byWeekday[start.getDay()] = (byWeekday[start.getDay()] ?? 0) + r.bill;

    const acc = guestAcc.get(r.guestId) ?? { name: r.guestName, total: 0, count: 0 };
    acc.total += r.bill;
    acc.count += 1;
    guestAcc.set(r.guestId, acc);

    if (r.tableMode === 'split') largeTableSplit.split += r.bill;
    if (r.tableMode === 'full') largeTableSplit.full += r.bill;

    totalDuration += r.durationSec;
  }

  for (const t of Object.keys(byType) as StationType[]) {
    const stats = byType[t];
    stats.avgDurationSec =
      stats.sessions > 0 ? Math.round(stats.avgDurationSec / stats.sessions) : 0;
  }

  const totalRevenue = rows.reduce((acc, r) => acc + r.bill, 0);
  const totalSessions = rows.length;
  const avgDurationSec = totalSessions > 0 ? Math.round(totalDuration / totalSessions) : 0;

  const topGuests = [...guestAcc.values()].sort((a, b) => b.total - a.total).slice(0, 5);

  return {
    totalSessions,
    totalRevenue,
    avgDurationSec,
    byType,
    byHour,
    byWeekday,
    topGuests,
    largeTableSplit,
  };
}

export interface MoneySummary {
  income: number;
  /** Income by origin: session checkouts, counter snack sales, manual entries. */
  incomeBySource: Record<AccountSource, number>;
  expense: number;
  profit: number;
  /** Income collected by method (mixed rows split in); expenses aren't netted off. */
  cash: number;
  online: number;
  /** Pay-later bills in range not yet settled: played, but not in the ledger until paid. */
  unpaid: number;
  unpaidCount: number;
}

/**
 * The money figures Accounts and Analytics both show, computed in one place
 * so the two pages cannot disagree. Everything collected or spent comes from
 * the ledger; bills still owed come from the session log, because they reach
 * the ledger only when settled.
 */
export function summarizeMoney(accounts: Account[], logs: SessionLog[]): MoneySummary {
  const incomeBySource: Record<AccountSource, number> = { session: 0, stock: 0, manual: 0 };
  let expense = 0;
  let cash = 0;
  let online = 0;
  for (const a of accounts) {
    if (a.type === 'expense') {
      expense += a.amount;
      continue;
    }
    incomeBySource[a.source] += a.amount;
    if (a.payment) {
      const split = paymentSplit({
        payment: a.payment,
        amount: a.amount,
        cashAmount: a.cashAmount,
        onlineAmount: a.onlineAmount,
      });
      cash += split.cash;
      online += split.online;
    }
  }
  const unpaidLogs = logs.filter((l) => l.pending);
  const income = round2(incomeBySource.session + incomeBySource.stock + incomeBySource.manual);
  return {
    income,
    incomeBySource: {
      session: round2(incomeBySource.session),
      stock: round2(incomeBySource.stock),
      manual: round2(incomeBySource.manual),
    },
    expense: round2(expense),
    profit: round2(income - expense),
    cash: round2(cash),
    online: round2(online),
    unpaid: round2(unpaidLogs.reduce((sum, l) => sum + l.bill, 0)),
    unpaidCount: unpaidLogs.length,
  };
}

export interface StockSummary {
  totalRevenue: number;
  unitsSold: number;
  /** Snack revenue split by where the sale happened. */
  bySource: { session: number; standalone: number };
  /** Best sellers by revenue. */
  byItem: { name: string; units: number; revenue: number }[];
}

/** Aggregates `sale` stock movements for the Analytics snack section. */
export function summarizeStock(movements: StockMovement[]): StockSummary {
  const itemAcc = new Map<string, { name: string; units: number; revenue: number }>();
  const bySource = { session: 0, standalone: 0 };
  let totalRevenue = 0;
  let unitsSold = 0;

  for (const m of movements) {
    if (m.type !== 'sale') continue;
    const revenue = m.amount ?? (m.unitPrice ?? 0) * m.qty;
    totalRevenue += revenue;
    unitsSold += m.qty;
    if (m.source === 'session') bySource.session += revenue;
    else if (m.source === 'standalone') bySource.standalone += revenue;

    const acc = itemAcc.get(m.stockItemId) ?? { name: m.name, units: 0, revenue: 0 };
    acc.units += m.qty;
    acc.revenue += revenue;
    itemAcc.set(m.stockItemId, acc);
  }

  const byItem = [...itemAcc.values()].sort((a, b) => b.revenue - a.revenue);
  return { totalRevenue, unitsSold, bySource, byItem };
}

export interface MonthTotals {
  month: string;
  income: number;
  expense: number;
  profit: number;
}

export function monthTotals(accounts: Account[]): MonthTotals[] {
  const map = new Map<string, { income: number; expense: number }>();
  for (const a of accounts) {
    const t = map.get(a.businessMonth) ?? { income: 0, expense: 0 };
    if (a.type === 'income') t.income += a.amount;
    else t.expense += a.amount;
    map.set(a.businessMonth, t);
  }
  const out: MonthTotals[] = [];
  for (const [month, { income, expense }] of map) {
    out.push({ month, income, expense, profit: income - expense });
  }
  out.sort((a, b) => (a.month < b.month ? 1 : -1));
  return out;
}
