import { act, renderHook, waitFor } from '@testing-library/react';
import { Timestamp } from 'firebase/firestore';
import type * as Firestore from 'firebase/firestore';
import { useUnpaidSessions } from './useUnpaidSessions';

const { onSnapshot, where, unsubscribe } = vi.hoisted(() => ({
  onSnapshot: vi.fn(),
  where: vi.fn(),
  unsubscribe: vi.fn(),
}));
vi.mock('@/lib/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', async (importOriginal) => ({
  ...(await importOriginal<typeof Firestore>()),
  collection: () => ({}),
  query: (...args: unknown[]) => args,
  where,
  onSnapshot,
}));

function document(id: string, businessDate: string) {
  return {
    id,
    data: () => ({
      stationId: 'pool-1',
      stationType: 'pool',
      guestId: id,
      guestName: id,
      startTime: Timestamp.fromDate(new Date(`${businessDate}T12:00:00`)),
      endTime: Timestamp.fromDate(new Date(`${businessDate}T13:00:00`)),
      durationSec: 3600,
      rateSnapshot: 100,
      sessionBill: 100,
      extras: 0,
      extrasItems: [],
      bill: 100,
      minApplied: false,
      pending: true,
      businessDate,
      businessMonth: businessDate.slice(0, 7),
    }),
  };
}
type FakeDoc = ReturnType<typeof document>;
let receive: (snapshot: { forEach: (callback: (doc: FakeDoc) => void) => void }) => void;
let fail: (error: Error) => void;
function emit(docs: FakeDoc[]) {
  act(() => receive({ forEach: (callback) => docs.forEach(callback) }));
}
beforeEach(() => {
  vi.clearAllMocks();
  onSnapshot.mockImplementation((_query: unknown, next: typeof receive, error: typeof fail) => {
    receive = next;
    fail = error;
    return unsubscribe;
  });
});

test('reads pending bills across all dates without a date filter or page limit', async () => {
  const { result } = renderHook(() => useUnpaidSessions(true));
  expect(where).toHaveBeenCalledTimes(1);
  expect(where).toHaveBeenCalledWith('pending', '==', true);
  emit([document('recent', '2026-10-28'), document('old', '2025-01-01')]);
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.rows.map((row) => row.id)).toEqual(['old', 'recent']);
  emit([document('recent', '2026-10-28')]);
  expect(result.current.rows.map((row) => row.id)).toEqual(['recent']);
});

test('subscribes only when open and ignores callbacks after cleanup', () => {
  const { result, rerender, unmount } = renderHook(({ enabled }) => useUnpaidSessions(enabled), {
    initialProps: { enabled: false },
  });
  expect(onSnapshot).not.toHaveBeenCalled();
  rerender({ enabled: true });
  emit([document('old', '2025-01-01')]);
  rerender({ enabled: false });
  expect(unsubscribe).toHaveBeenCalledTimes(1);
  emit([]);
  expect(result.current.rows).toHaveLength(1);
  unmount();
});

test('reports malformed bills and supports retry after a failed read', () => {
  const { result } = renderHook(() => useUnpaidSessions(true));
  const invalid = document('bad', '2026-10-28');
  invalid.data = () => ({ ...document('bad', '2026-10-28').data(), bill: -1 });
  emit([invalid, document('old', '2025-01-01')]);
  expect(result.current.skipped).toBe(1);
  act(() => fail(new Error('Offline')));
  expect(result.current.error).toBe('Offline');
  act(() => result.current.retry());
  expect(unsubscribe).toHaveBeenCalled();
  expect(onSnapshot).toHaveBeenCalledTimes(2);
  expect(result.current.loading).toBe(true);
});
