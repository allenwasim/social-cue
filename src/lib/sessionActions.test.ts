import { Timestamp } from 'firebase/firestore';
import type * as Firestore from 'firebase/firestore';
import { stopSession } from './sessionActions';

const { get, update, runTransaction } = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
  runTransaction: vi.fn(),
}));

vi.mock('./firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', async (importOriginal) => ({
  ...(await importOriginal<typeof Firestore>()),
  doc: (_db: unknown, collection: string, id: string) => ({ collection, id }),
  runTransaction,
}));

const nowMs = Date.UTC(2026, 9, 24, 12);

function legacySession() {
  return {
    stationId: 'board-2',
    stationType: 'board',
    guestId: 'guest-1',
    guestName: 'Asha',
    startTime: Timestamp.fromMillis(nowMs - 600_000),
    status: 'active',
    rateSnapshot: 100,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  runTransaction.mockImplementation(
    (_db: unknown, callback: (tx: { get: typeof get; update: typeof update }) => Promise<void>) =>
      callback({ get, update }),
  );
});

test('stops older sessions with missing optional billing fields', async () => {
  get.mockResolvedValue({ data: legacySession });

  await stopSession({ stationId: 'board-2', nowMs });

  expect(update).toHaveBeenCalledWith(
    { collection: 'sessions', id: 'board-2' },
    expect.objectContaining({
      status: 'stopped',
      totalSec: 600,
      sessionBill: 60,
      bill: 60,
      minApplied: true,
      stoppedAt: Timestamp.fromMillis(nowMs),
    }),
  );
});

test('stops a linked party while preserving extras and the primary minimum', async () => {
  get.mockImplementation(({ id }: { id: string }) =>
    Promise.resolve({
      data: () => ({
        ...legacySession(),
        stationId: id,
        groupId: 'party-1',
        groupPrimary: id === 'board-2',
        priorLegs: [],
        extras: id === 'board-2' ? 20 : 0,
      }),
    }),
  );

  await stopSession({ stationId: 'board-2', linkedStationIds: ['pool-1'], nowMs });

  expect(update).toHaveBeenCalledTimes(2);
  expect(update).toHaveBeenNthCalledWith(
    1,
    expect.objectContaining({ id: 'board-2' }),
    expect.objectContaining({ bill: 80, minApplied: true }),
  );
  expect(update).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({ id: 'pool-1' }),
    expect.objectContaining({ bill: 16.67, minApplied: false }),
  );
});
