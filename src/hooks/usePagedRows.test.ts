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
  where: (...args: unknown[]) => ({ where: args }),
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

test('an equality filter narrows both the pages and the count', async () => {
  pages = [[makeDoc('e1')]];
  const { result } = renderHook(() =>
    usePagedRows<{ id: string }>({
      collectionPath: 'accounts',
      where: { field: 'type', value: 'expense' },
      parse: (id) => ({ id }),
      range,
      pageSize: 5,
    }),
  );
  await waitFor(() => expect(result.current.loading).toBe(false));
  await waitFor(() => expect(getCountFromServer).toHaveBeenCalled());

  // Rules let staff list only expenses, so neither read may omit the filter.
  const filter = { where: ['type', '==', 'expense'] };
  const pageQuery = getDocs.mock.calls[0]?.[0] as unknown[];
  expect(pageQuery.flat()).toContainEqual(filter);
  expect(getCountFromServer.mock.calls[0]?.[0]).toContainEqual(filter);
});

test('exposes page one while larger continuation batches and the range total load', async () => {
  let finish!: (value: ReturnType<typeof snapshotOf>) => void;
  getDocs.mockResolvedValueOnce(snapshotOf([makeDoc('a'), makeDoc('b')])).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const { result } = renderHook(() =>
    usePagedRows({
      collectionPath: 'accounts',
      parse: (id) => ({ id }),
      range,
      pageSize: 2,
      fetchAll: true,
      fetchAllPageSize: 10,
    }),
  );
  await waitFor(() => expect(result.current.rows).toHaveLength(2));
  expect(result.current.loading).toBe(true);
  expect(result.current.loadingMore).toBe(true);
  expect(getCountFromServer).toHaveBeenCalledOnce();
  finish(snapshotOf([makeDoc('c')]));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
  expect(result.current.hasMore).toBe(false);
});

test('keeps already loaded rows when a continuation fails', async () => {
  getDocs
    .mockResolvedValueOnce(snapshotOf([makeDoc('a'), makeDoc('b')]))
    .mockRejectedValueOnce(new Error('Connection interrupted'));
  const { result } = renderHook(() =>
    usePagedRows({
      collectionPath: 'accounts',
      parse: (id) => ({ id }),
      range,
      pageSize: 2,
      fetchAll: true,
    }),
  );
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.rows).toHaveLength(2);
  expect(result.current.error).toBe('Connection interrupted');
  expect(result.current.hasMore).toBe(true);
});

test('a range change clears old rows and ignores stale responses', async () => {
  let finishOld!: (value: ReturnType<typeof snapshotOf>) => void;
  getDocs
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishOld = resolve;
        }),
    )
    .mockResolvedValueOnce(snapshotOf([makeDoc('new')]));
  const { result, rerender } = renderHook(
    ({ selected }) =>
      usePagedRows({
        collectionPath: 'accounts',
        parse: (id) => ({ id }),
        range: selected,
      }),
    { initialProps: { selected: range } },
  );
  rerender({ selected: { ...range, from: new Date('2026-07-01') } });
  await waitFor(() => expect(result.current.rows.map((r) => r.id)).toEqual(['new']));
  finishOld(snapshotOf([makeDoc('old')]));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.rows.map((r) => r.id)).toEqual(['new']);
});
