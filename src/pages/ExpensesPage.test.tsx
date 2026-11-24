import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { Timestamp } from 'firebase/firestore';
import type * as Firestore from 'firebase/firestore';
import { accountSchema } from '@/lib/schemas';
import { ExpensesPage } from './ExpensesPage';
import { FLOOR_PATH } from '@/routes/paths';

const { addDoc, pagedRows, refresh, role } = vi.hoisted(() => ({
  addDoc: vi.fn(),
  pagedRows: vi.fn(),
  refresh: vi.fn(),
  role: { current: 'staff' },
}));
vi.mock('@/lib/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', async (importOriginal) => ({
  ...(await importOriginal<typeof Firestore>()),
  collection: (_db: unknown, path: string) => ({ path }),
  addDoc,
}));
vi.mock('@/hooks/usePagedRows', () => ({ usePagedRows: pagedRows }));
vi.mock('@/auth/useAuthContext', () => ({
  useAuthContext: () => ({ status: { state: 'authed', user: { role: role.current } } }),
}));

function expense(id: string, category: string, amount: number, businessDate: string) {
  return accountSchema.parse({
    id,
    type: 'expense',
    source: 'manual',
    category,
    amount,
    payment: 'cash',
    remark: '',
    businessDate,
    businessMonth: businessDate.slice(0, 7),
    createdAt: Timestamp.fromMillis(0),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  role.current = 'staff';
  addDoc.mockResolvedValue({ id: 'new' });
  pagedRows.mockReturnValue({
    rows: [
      expense('a', 'Electricity', 450, '2026-10-02'),
      expense('b', 'Shop maintenance', 120, '2026-10-20'),
    ],
    loading: false,
    loadingMore: false,
    hasMore: false,
    total: 2,
    skipped: 0,
    error: null,
    loadMore: vi.fn(),
    loadAll: vi.fn(),
    refresh,
  });
});

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/expenses']}>
      <Routes>
        <Route path={FLOOR_PATH} element={<p>Floor</p>} />
        <Route path="/expenses" element={<ExpensesPage />} />
      </Routes>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

test('staff see the expense entries, newest first, with the range total', () => {
  renderPage();
  // The query must ask for expenses only — it is all the rules let staff read.
  expect(pagedRows).toHaveBeenCalledWith(
    expect.objectContaining({
      collectionPath: 'accounts',
      where: { field: 'type', value: 'expense' },
    }),
  );
  const items = within(screen.getByRole('list')).getAllByRole('listitem');
  expect(items[0]).toHaveTextContent('Shop maintenance');
  expect(items[0]).toHaveTextContent('20 Oct 2026');
  expect(items[1]).toHaveTextContent('Electricity');
  expect(screen.getByText('₹570 spent across 2 entries.')).toBeInTheDocument();
});

test('staff log an expense without being offered income', async () => {
  const user = renderPage();
  await user.click(screen.getByRole('button', { name: 'Add expense' }));
  const sheet = screen.getByRole('dialog');
  expect(within(sheet).queryByRole('tab', { name: 'Income' })).not.toBeInTheDocument();

  await user.selectOptions(within(sheet).getByLabelText('Category'), 'Electricity');
  await user.type(within(sheet).getByLabelText('Amount (₹)'), '450');
  await user.click(within(sheet).getByRole('button', { name: 'Save expense' }));

  expect(addDoc).toHaveBeenCalledWith(
    { path: 'accounts' },
    expect.objectContaining({
      type: 'expense',
      source: 'manual',
      category: 'Electricity',
      amount: 450,
      payment: 'cash',
    }),
  );
  expect(refresh).toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('a failed save keeps what was typed and says why', async () => {
  addDoc.mockRejectedValue(new Error('Missing or insufficient permissions.'));
  const user = renderPage();
  await user.click(screen.getByRole('button', { name: 'Add expense' }));
  const sheet = screen.getByRole('dialog');
  await user.type(within(sheet).getByLabelText('Amount (₹)'), '120');
  await user.click(within(sheet).getByRole('button', { name: 'Save expense' }));

  expect(await within(sheet).findByRole('alert')).toHaveTextContent('insufficient permissions');
  expect(within(sheet).getByLabelText('Amount (₹)')).toHaveValue('120');
  expect(refresh).not.toHaveBeenCalled();
});

test('read-only shareholders are sent back to the floor', () => {
  role.current = 'shareholder';
  renderPage();
  expect(screen.getByText('Floor')).toBeInTheDocument();
});
