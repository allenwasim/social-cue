import { Timestamp } from 'firebase/firestore';
import type * as Firestore from 'firebase/firestore';
import { sessionLogSchema } from './schemas';
import {
  continuePendingSession,
  resumeSession,
  settleSessionLog,
  stopSession,
} from './sessionActions';

const { get, update, set, remove, runTransaction, updateDoc, batch } = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
  set: vi.fn(),
  remove: vi.fn(),
  runTransaction: vi.fn(),
  updateDoc: vi.fn(),
  batch: { update: vi.fn(), set: vi.fn(), commit: vi.fn() },
}));

vi.mock('./firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', async (importOriginal) => ({
  ...(await importOriginal<typeof Firestore>()),
  collection: (_db: unknown, path: string) => ({ path }),
  doc: (parent: unknown, collection?: string, id?: string) =>
    collection == null ? { collection: (parent as { path: string }).path } : { collection, id },
  runTransaction,
  updateDoc,
  writeBatch: () => batch,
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
  runTransaction.mockImplementation((_db: unknown, callback: (tx: unknown) => Promise<void>) =>
    callback({ get, update, set, delete: remove }),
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

test('resume banks only stopped time and repeated resume is idempotent', async () => {
  let data = {
    ...legacySession(),
    status: 'stopped',
    pausedSec: 120,
    stoppedAt: Timestamp.fromMillis(nowMs - 300_000),
  };
  get.mockImplementation(() => Promise.resolve({ data: () => data }));
  update.mockImplementation((_ref: unknown, patch: Partial<typeof data>) => {
    data = { ...data, ...patch };
  });
  await resumeSession('board-2', [], nowMs);
  expect(data.pausedSec).toBe(420);
  await resumeSession('board-2', [], nowMs + 60_000);
  expect(update).toHaveBeenCalledTimes(1);
  expect(data.pausedSec).toBe(420);
});

function snapshot(data: unknown): { data: () => unknown; exists: () => boolean } {
  return { data: () => data, exists: () => data !== undefined };
}

function pendingLog() {
  return sessionLogSchema.parse({
    id: 'log-1',
    stationId: 'pool-1',
    stationType: 'pool',
    guestId: 'guest-1',
    guestName: 'Asha',
    guestPhone: '98765',
    startTime: Timestamp.fromMillis(nowMs - 3600_000),
    endTime: Timestamp.fromMillis(nowMs),
    durationSec: 3600,
    rateSnapshot: 100,
    sessionBill: 100,
    extras: 0,
    extrasItems: [],
    bill: 100,
    minApplied: false,
    pending: true,
    businessDate: '2026-10-24',
    businessMonth: '2026-10',
  });
}

test('settling for a different amount rewrites the bill and books what was paid', async () => {
  await settleSessionLog(pendingLog(), { payment: 'cash', amount: 80 });

  expect(batch.update).toHaveBeenCalledWith(
    { collection: 'sessionLog', id: 'log-1' },
    expect.objectContaining({ bill: 80, payment: 'cash' }),
  );
  expect(batch.set).toHaveBeenCalledWith(
    { collection: 'accounts' },
    expect.objectContaining({ amount: 80, sessionLogId: 'log-1', businessDate: '2026-10-24' }),
  );
  expect(batch.commit).toHaveBeenCalled();
});

test('a mixed split must add up to the amount being settled', async () => {
  await expect(
    settleSessionLog(pendingLog(), {
      payment: 'mixed',
      amount: 80,
      cashAmount: 50,
      onlineAmount: 50,
    }),
  ).rejects.toThrow('Cash + online must add up to the bill');
  await expect(settleSessionLog(pendingLog(), { payment: 'cash', amount: -1 })).rejects.toThrow(
    'Enter a valid amount',
  );
  expect(batch.commit).not.toHaveBeenCalled();
});

test('continuing an unpaid bill starts the new table with it and removes the entry', async () => {
  const log = pendingLog();
  get.mockImplementation(({ collection }: { collection: string }) =>
    Promise.resolve(collection === 'sessionLog' ? snapshot(log) : snapshot(undefined)),
  );

  await continuePendingSession({
    log,
    toStationId: 'board-2',
    pricing: { ps4: 150, board: 80, pool: 100 },
  });

  // Tagged first: the rules only let staff remove an entry naming its new table.
  expect(updateDoc).toHaveBeenCalledWith(
    { collection: 'sessionLog', id: 'log-1' },
    { continuedTo: 'board-2' },
  );
  expect(set).toHaveBeenCalledWith(
    { collection: 'sessions', id: 'board-2' },
    expect.objectContaining({
      stationType: 'board',
      guestId: 'guest-1',
      guestName: 'Asha',
      guestPhone: '98765',
      status: 'active',
      rateSnapshot: 80,
      priorLegs: [{ stationId: 'pool-1', stationType: 'pool', durationSec: 3600, amount: 100 }],
      carriedLogId: 'log-1',
    }),
  );
  expect(remove).toHaveBeenCalledWith({ collection: 'sessionLog', id: 'log-1' });
});

test('continuing onto a busy table leaves the unpaid entry in place', async () => {
  const log = pendingLog();
  get.mockResolvedValue(snapshot(log));

  await expect(
    continuePendingSession({
      log,
      toStationId: 'board-2',
      pricing: { ps4: 150, board: 80, pool: 100 },
    }),
  ).rejects.toThrow('Board 2 is occupied');
  expect(set).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});
