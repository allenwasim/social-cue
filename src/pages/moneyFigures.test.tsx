import { render, screen, cleanup } from '@testing-library/react';
import { Timestamp } from 'firebase/firestore';
import { accountSchema, sessionLogSchema, type Account, type SessionLog } from '@/lib/schemas';
import { AccountsPage } from './AccountsPage';
import { AnalyticsPage } from './AnalyticsPage';

const { data } = vi.hoisted(() => ({
  data: { accounts: [] as unknown[], sessionLog: [] as unknown[] },
}));
vi.mock('@/lib/firebase', () => ({ db: {} }));
vi.mock('@/auth/useAuthContext', () => ({
  useAuthContext: () => ({ status: { state: 'authed', user: { role: 'admin' } } }),
}));
vi.mock('@/hooks/usePagedRows', () => ({
  usePagedRows: ({ collectionPath }: { collectionPath: string }) => {
    const rows =
      collectionPath === 'accounts'
        ? data.accounts
        : collectionPath === 'sessionLog'
          ? data.sessionLog
          : [];
    return {
      rows,
      loading: false,
      loadingMore: false,
      hasMore: false,
      total: rows.length,
      skipped: 0,
      error: null,
      loadMore: vi.fn(),
      loadAll: vi.fn(),
      refresh: vi.fn(),
    };
  },
}));

function entry(overrides: Partial<Account> & Pick<Account, 'id' | 'type' | 'source'>): Account {
  return accountSchema.parse({
    category: 'Misc',
    amount: 0,
    remark: '',
    businessDate: '2026-10-29',
    businessMonth: '2026-10',
    createdAt: Timestamp.fromMillis(0),
    ...overrides,
  });
}

function bill(id: string, amount: number, paid: boolean): SessionLog {
  return sessionLogSchema.parse({
    id,
    stationId: 'pool-1',
    stationType: 'pool',
    guestId: id,
    guestName: id,
    startTime: Timestamp.fromDate(new Date('2026-10-29T18:00:00')),
    endTime: Timestamp.fromDate(new Date('2026-10-29T19:00:00')),
    durationSec: 3600,
    rateSnapshot: 100,
    sessionBill: amount,
    extras: 0,
    extrasItems: [],
    bill: amount,
    minApplied: false,
    ...(paid ? { payment: 'cash' } : { pending: true }),
    businessDate: '2026-10-29',
    businessMonth: '2026-10',
  });
}

beforeEach(() => {
  data.sessionLog = [bill('paid', 300, true), bill('owed', 120, false)];
  data.accounts = [
    entry({
      id: 's',
      type: 'income',
      source: 'session',
      amount: 300,
      payment: 'cash',
      sessionLogId: 'paid',
    }),
    entry({ id: 'c', type: 'income', source: 'stock', amount: 40, payment: 'online' }),
    entry({ id: 'm', type: 'income', source: 'manual', amount: 25, payment: 'cash' }),
    entry({ id: 'e', type: 'expense', source: 'manual', amount: 150, payment: 'cash' }),
  ];
});

/** Text of the card or row that a figure's label sits in. */
function figure(label: string | RegExp, selector: string): string {
  return screen.getByText(label, { selector }).parentElement?.textContent ?? '';
}

test('Accounts and Analytics show the same money figures', () => {
  render(<AccountsPage />);
  const accounts = {
    income: figure('Income', 'p'),
    expense: figure('Expense', 'p'),
    profit: figure('Profit', 'p'),
    cash: figure('Cash collected', 'p'),
    online: figure('Online collected', 'p'),
    unpaid: figure(/^Unpaid bills/, 'p'),
  };
  cleanup();

  render(<AnalyticsPage />);
  const analytics = {
    income: figure('Income', 'p'),
    expense: figure('Expense', 'p'),
    profit: figure('Profit', 'p'),
    cash: figure('Cash', 'span'),
    online: figure('Online', 'span'),
    unpaid: figure('Unpaid bills', 'span'),
  };

  // Session, counter-snack and manual income all count; expenses don't net off cash.
  expect(accounts.income).toContain('₹365');
  expect(analytics.income).toContain('₹365');
  expect(accounts.expense).toContain('₹150');
  expect(analytics.expense).toContain('₹150');
  expect(accounts.profit).toContain('₹215');
  expect(analytics.profit).toContain('₹215');
  expect(accounts.cash).toContain('₹325');
  expect(analytics.cash).toContain('₹325');
  expect(accounts.online).toContain('₹40');
  expect(analytics.online).toContain('₹40');
  expect(accounts.unpaid).toContain('₹120');
  expect(analytics.unpaid).toContain('₹120');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('Analytics flags a session bill that never reached the ledger', () => {
  data.sessionLog = [...data.sessionLog, bill('lost', 90, true)];
  render(<AnalyticsPage />);
  expect(screen.getByRole('alert')).toHaveTextContent('Session bills and the ledger differ by ₹90');
});

test('Accounts and Analytics open on this month', () => {
  render(<AccountsPage />);
  expect(screen.getByRole('tab', { name: 'This month' })).toHaveAttribute('aria-selected', 'true');
  cleanup();

  render(<AnalyticsPage />);
  expect(screen.getByRole('tab', { name: 'This month' })).toHaveAttribute('aria-selected', 'true');
});
