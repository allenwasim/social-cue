import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Timestamp } from 'firebase/firestore';
import type { StockItem } from '@/lib/schemas';
import type * as StockActions from '@/lib/stockActions';
import { StockPage } from './StockPage';

const { stockHook, sell, download } = vi.hoisted(() => ({
  stockHook: vi.fn(),
  sell: vi.fn(),
  download: vi.fn(),
}));
vi.mock('@/lib/firebase', () => ({ db: {} }));
vi.mock('@/lib/exportXlsx', () => ({ downloadXlsx: download }));
vi.mock('@/hooks/useStockItems', () => ({ useStockItems: stockHook }));
vi.mock('@/hooks/usePagedRows', () => ({
  usePagedRows: () => ({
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
  }),
}));
vi.mock('@/auth/useAuthContext', () => ({
  useAuthContext: () => ({ status: { state: 'authed', user: { role: 'admin' } } }),
}));
vi.mock('@/lib/stockActions', async (importOriginal) => ({
  ...(await importOriginal<typeof StockActions>()),
  sellStockStandalone: sell,
}));

function makeStock(overrides: Partial<StockItem> & Pick<StockItem, 'id' | 'name'>): StockItem {
  return {
    price: 40,
    quantity: 10,
    order: 0,
    soldCount: 0,
    archived: false,
    createdAt: Timestamp.fromMillis(0),
    ...overrides,
  };
}

const cola = makeStock({ id: 'cola', name: 'Cola', price: 40 });
const chips = makeStock({ id: 'chips', name: 'Chips', price: 20 });
const coffee = makeStock({ id: 'coffee', name: 'Cold Coffee', price: 60 });

beforeEach(() => {
  vi.clearAllMocks();
  sell.mockResolvedValue(undefined);
  stockHook.mockReturnValue({ items: [cola, chips, coffee], loading: false });
});

async function openSellSheet() {
  const user = userEvent.setup();
  render(<StockPage />);
  await user.click(screen.getByRole('button', { name: 'Sell' }));
  return { user, sheet: screen.getByRole('dialog') };
}

test('search narrows the sell list by name, ignoring case', async () => {
  const { user, sheet } = await openSellSheet();
  await user.type(within(sheet).getByLabelText('Search snacks'), 'co');

  expect(within(sheet).getByRole('button', { name: 'Add one Cola' })).toBeInTheDocument();
  expect(within(sheet).getByRole('button', { name: 'Add one Cold Coffee' })).toBeInTheDocument();
  expect(within(sheet).queryByRole('button', { name: 'Add one Chips' })).not.toBeInTheDocument();
});

test('says so when nothing matches the search', async () => {
  const { user, sheet } = await openSellSheet();
  await user.type(within(sheet).getByLabelText('Search snacks'), 'tea');

  expect(within(sheet).getByText('No snacks match “tea”.')).toBeInTheDocument();
});

test('quantities picked before a new search stay in the sale', async () => {
  const { user, sheet } = await openSellSheet();
  const search = within(sheet).getByLabelText('Search snacks');

  await user.type(search, 'cola');
  await user.click(within(sheet).getByRole('button', { name: 'Add one Cola' }));
  await user.clear(search);
  await user.type(search, 'chips');
  await user.click(within(sheet).getByRole('button', { name: 'Add one Chips' }));

  await user.click(within(sheet).getByRole('button', { name: /^Sell · / }));
  expect(sell).toHaveBeenCalledWith({
    lines: [
      { item: cola, qty: 1 },
      { item: chips, qty: 1 },
    ],
    payment: 'cash',
  });
});

test('exports every snack on the shelf, whatever the search says', async () => {
  const user = userEvent.setup();
  const retired = makeStock({ id: 'retired', name: 'Retired Soda', archived: true });
  stockHook.mockReturnValue({ items: [chips, cola, coffee, retired], loading: false });
  render(<StockPage />);

  await user.click(screen.getByRole('tab', { name: 'Inventory' }));
  await user.type(screen.getByLabelText('Search stock'), 'cola');
  await user.click(screen.getByRole('button', { name: 'Export .xlsx' }));

  expect(download).toHaveBeenCalledTimes(1);
  const [rows, filename, sheet] = download.mock.calls[0] as [
    Record<string, unknown>[],
    string,
    string,
  ];
  expect(rows.map((r) => r.Snack)).toEqual(['Chips', 'Cola', 'Cold Coffee', 'Total']);
  expect(filename).toMatch(/^stock-inventory_\d{4}-\d{2}-\d{2}_\d{4}\.xlsx$/);
  expect(sheet).toBe('Inventory');
});
