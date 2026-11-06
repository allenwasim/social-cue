import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest';
import {
  assertSucceeds,
  assertFails,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, deleteField, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { authed, makeEnv, seed } from './setup';

const STAFF = 'staff@example.com';

let env: RulesTestEnvironment;

function logRow(overrides: Record<string, unknown> = {}) {
  return {
    stationId: 'pool-1',
    guestName: 'X',
    durationSec: 3600,
    bill: 100,
    remark: '',
    pending: true,
    businessDate: '2026-05-24',
    businessMonth: '2026-05',
    ...overrides,
  };
}

describe('pay-later settle and continue', () => {
  beforeAll(async () => {
    env = await makeEnv();
  });

  // Each test consumes the unpaid entry, so every test starts from fresh data.
  beforeEach(async () => {
    await env.clearFirestore();
    await seed(env, {
      whitelistEmails: [STAFF],
      users: [{ uid: 'staffuid', email: STAFF, role: 'staff' }],
    });
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'sessionLog/unpaid'), logRow());
      await setDoc(doc(ctx.firestore(), 'sessionLog/paid'), logRow({ pending: false }));
    });
  });

  afterAll(async () => {
    await env.cleanup();
  });

  test('staff can settle an unpaid bill for a different amount', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(
      updateDoc(doc(db, 'sessionLog/unpaid'), {
        bill: 80,
        payment: 'cash',
        pending: deleteField(),
      }),
    );
  });

  test('staff still cannot change the bill once it is settled', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertFails(updateDoc(doc(db, 'sessionLog/paid'), { bill: 80 }));
  });

  test('staff can continue an unpaid bill onto a table that carries it', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(updateDoc(doc(db, 'sessionLog/unpaid'), { continuedTo: 'board-2' }));

    const batch = writeBatch(db);
    batch.set(doc(db, 'sessions/board-2'), {
      stationId: 'board-2',
      status: 'active',
      carriedLogId: 'unpaid',
    });
    batch.delete(doc(db, 'sessionLog/unpaid'));
    await assertSucceeds(batch.commit());
  });

  test('staff cannot delete an unpaid bill without a session taking it over', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(updateDoc(doc(db, 'sessionLog/unpaid'), { continuedTo: 'board-2' }));
    await assertFails(deleteDoc(doc(db, 'sessionLog/unpaid')));

    // A session on the tagged table that carries some other entry is no cover either.
    const batch = writeBatch(db);
    batch.set(doc(db, 'sessions/board-2'), { stationId: 'board-2', carriedLogId: 'other' });
    batch.delete(doc(db, 'sessionLog/unpaid'));
    await assertFails(batch.commit());
  });

  test('staff cannot delete an untagged unpaid bill, even alongside a carrying session', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'sessions/board-2'), { stationId: 'board-2', carriedLogId: 'unpaid' });
    batch.delete(doc(db, 'sessionLog/unpaid'));
    await assertFails(batch.commit());
  });

  test('a settled entry cannot be tagged or continued', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertFails(updateDoc(doc(db, 'sessionLog/paid'), { continuedTo: 'board-2' }));
  });
});
