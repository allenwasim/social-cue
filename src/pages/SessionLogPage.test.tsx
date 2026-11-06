import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { Timestamp } from 'firebase/firestore';
import { sessionLogSchema } from '@/lib/schemas';
import { SessionLogPage } from './SessionLogPage';

const { unpaidHook, historyHook, download } = vi.hoisted(() => ({
  unpaidHook: vi.fn(),
  historyHook: vi.fn(),
  download: vi.fn(),
}));
vi.mock('@/lib/firebase', () => ({ db: {} }));
vi.mock('@/hooks/useUnpaidSessions', () => ({ useUnpaidSessions: unpaidHook }));
vi.mock('@/hooks/usePagedRows', () => ({ usePagedRows: historyHook }));
vi.mock('@/hooks/useStockItems', () => ({ useStockItems: () => ({ items: [], loading: false }) }));
vi.mock('@/auth/useAuthContext', () => ({
  useAuthContext: () => ({ status: { state: 'authed', user: { role: 'admin' } } }),
}));
vi.mock('@/lib/exportXlsx', () => ({ downloadXlsx: download }));
function log(id: string, name: string, date: string, bill: number) {
  return sessionLogSchema.parse({
    id,
    stationId: 'pool-1',
    stationType: 'pool',
    guestId: id,
    guestName: name,
    startTime: Timestamp.fromDate(new Date(`${date}T12:00:00`)),
    endTime: Timestamp.fromDate(new Date(`${date}T13:00:00`)),
    durationSec: 3600,
    rateSnapshot: 100,
    sessionBill: bill,
    extras: 0,
    extrasItems: [],
    bill,
    minApplied: false,
    pending: true,
    businessDate: date,
    businessMonth: date.slice(0, 7),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  historyHook.mockReturnValue({
    rows: [],
    loading: false,
    loadingMore: false,
    hasMore: false,
    total: 0,
    skipped: 0,
    error: null,
    loadMore: vi.fn(),
    loadAll: vi.fn(),
    refresh: vi.fn(),
  });
  unpaidHook.mockReturnValue({
    rows: [
      log('old', 'Older guest', '2025-01-01', 100),
      log('new', 'Recent guest', '2026-10-28', 200),
    ],
    loading: false,
    error: null,
    skipped: 0,
    retry: vi.fn(),
  });
});
test('all unpaid shows older debts, retains the full balance during search, and exports visible bills', async () => {
  render(
    <MemoryRouter>
      <SessionLogPage />
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'All unpaid' }));
  expect(unpaidHook).toHaveBeenLastCalledWith(true);
  expect(screen.getByText('Older guest')).toBeInTheDocument();
  expect(screen.getByText('₹300')).toBeInTheDocument();
  expect(screen.queryByRole('tab', { name: 'This month' })).not.toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Search guest or phone'), 'Older');
  expect(screen.queryByText('Recent guest')).not.toBeInTheDocument();
  expect(screen.getByText('₹300')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Export .xlsx' }));
  expect(download).toHaveBeenCalledWith(
    [expect.objectContaining({ Guest: 'Older guest' })],
    'session-log_all-unpaid.xlsx',
  );
});
test('a failed unpaid query never looks like a zero balance or all-paid result', async () => {
  unpaidHook.mockReturnValue({
    rows: [],
    loading: false,
    error: 'Offline',
    skipped: 0,
    retry: vi.fn(),
  });
  render(
    <MemoryRouter>
      <SessionLogPage />
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'All unpaid' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Could not load bills');
  expect(screen.queryByText(/All caught up/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Export .xlsx' })).toBeDisabled();
});

test('shows the first sessions while the rest of the range is loading', () => {
  historyHook.mockReturnValue({
    rows: [log('first', 'First loaded guest', '2026-10-28', 200)],
    loading: true,
    loadingMore: true,
    hasMore: true,
    total: 250,
    skipped: 0,
    error: null,
    loadMore: vi.fn(),
    loadAll: vi.fn(),
    refresh: vi.fn(),
  });
  render(
    <MemoryRouter>
      <SessionLogPage />
    </MemoryRouter>,
  );
  expect(screen.getByText('First loaded guest')).toBeInTheDocument();
  expect(screen.getByText('Loaded · ₹200')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Export .xlsx' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
});

test('keeps settlement visible and reveals secondary actions with bill details', async () => {
  render(
    <MemoryRouter>
      <SessionLogPage />
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'All unpaid' }));
  expect(screen.getAllByRole('button', { name: 'Settle' })).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /Older guest/ }));
  expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
});
test('opens on today', () => {
  render(
    <MemoryRouter>
      <SessionLogPage />
    </MemoryRouter>,
  );
  expect(screen.getByRole('tab', { name: 'Today' })).toHaveAttribute('aria-selected', 'true');
});
