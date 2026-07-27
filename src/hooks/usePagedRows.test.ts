import { renderHook, waitFor } from '@testing-library/react';
import { usePagedRows } from './usePagedRows';
import type { DateRange } from '@/lib/dateRange';

interface FakeDoc {
  id: string;
  data: () => Record<string, unknown>;
}

/** Pages the fake server will hand back, in order. */
let pages: FakeDoc[][] = [];
let pageIndex = 0;

const getDocs = vi.hoisted(() => vi.fn());
const getCountFromServer = vi.hoisted(() => vi.fn());

vi.mock('firebase/firestore', () => ({
  collection: () => ({}),
  query: (...args: unknown[]) => args,
  where: () => ({}),
  orderBy: () => ({}),
  limit: () => ({}),
  startAfter: () => ({}),
  getDocs,
  getCountFromServer,
}));
vi.mock('@/lib/firebase', () => ({ db: {} }));

function makeDoc(id: string, businessDate = '2026-07-20'): FakeDoc {
  return { id, data: () => ({ businessDate }) };
}

function snapshotOf(docs: FakeDoc[]) {
  return {
    docs,
    size: docs.length,
    forEach: (fn: (d: FakeDoc) => void) => docs.forEach(fn),
  };
}

const range: DateRange = {
  from: new Date('2026-06-25'),
  to: new Date('2026-07-25'),
  preset: '30d',
};

beforeEach(() => {
  pageIndex = 0;
  getDocs.mockReset();
  getDocs.mockImplementation(() => Promise.resolve(snapshotOf(pages[pageIndex++] ?? [])));
  getCountFromServer.mockReset();
  getCountFromServer.mockResolvedValue({ data: () => ({ count: 0 }) });
});

test('fetchAll keeps paging even when documents fail validation', async () => {
  // Two full pages then a short one. One document per page is malformed —
  // the old loop compared parsed rows to the page size and stopped after
  // the first page, so a 30-day range came back holding a few days.
  pages = [
    Array.from({ length: 5 }, (_, i) => makeDoc(`a${i}`)),
    Array.from({ length: 5 }, (_, i) => makeDoc(`b${i}`)),
    [makeDoc('c0')],
  ];

  const { result } = renderHook(() =>
    usePagedRows<{ id: string }>({
      collectionPath: 'accounts',
      // every doc whose id ends in 0 is "corrupt"
      parse: (id) => (id.endsWith('0') ? undefined : { id }),
      range,
      pageSize: 5,
      fetchAll: true,
    }),
  );

  await waitFor(() => expect(result.current.loading).toBe(false));
  await waitFor(() => expect(result.current.rows).toHaveLength(8));
  expect(getDocs).toHaveBeenCalledTimes(3);
  // and the malformed rows are reported rather than silently swallowed
  expect(result.current.skipped).toBe(3);
});

test('fetchAll stops as soon as a short page arrives', async () => {
  pages = [Array.from({ length: 5 }, (_, i) => makeDoc(`a${i}`)), [makeDoc('b1'), makeDoc('b2')]];

  const { result } = renderHook(() =>
    usePagedRows<{ id: string }>({
      collectionPath: 'accounts',
      parse: (id) => ({ id }),
      range,
      pageSize: 5,
      fetchAll: true,
    }),
  );

  await waitFor(() => expect(result.current.rows).toHaveLength(7));
  expect(getDocs).toHaveBeenCalledTimes(2);
  expect(result.current.hasMore).toBe(false);
});

test('without fetchAll only the first page loads and more is offered', async () => {
  pages = [Array.from({ length: 5 }, (_, i) => makeDoc(`a${i}`)), [makeDoc('b1')]];

  const { result } = renderHook(() =>
    usePagedRows<{ id: string }>({
      collectionPath: 'accounts',
      parse: (id) => ({ id }),
      range,
      pageSize: 5,
    }),
  );

  await waitFor(() => expect(result.current.rows).toHaveLength(5));
  expect(getDocs).toHaveBeenCalledTimes(1);
  expect(result.current.hasMore).toBe(true);
});

test('disabled ranges read nothing', async () => {
  pages = [[makeDoc('a1')]];
  const { result } = renderHook(() =>
    usePagedRows<{ id: string }>({
      collectionPath: 'accounts',
      parse: (id) => ({ id }),
      range,
      enabled: false,
    }),
  );

  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(getDocs).not.toHaveBeenCalled();
  expect(result.current.rows).toHaveLength(0);
});
