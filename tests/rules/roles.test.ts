import { afterAll, beforeAll, describe, test } from 'vitest';
import {
  assertSucceeds,
  assertFails,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { authed, makeEnv, seed } from './setup';

const STAFF = 'staff@example.com';
const ADMIN = 'admin@example.com';

let env: RulesTestEnvironment;

describe('staff vs admin', () => {
  beforeAll(async () => {
    env = await makeEnv();
    await seed(env, {
      whitelistEmails: [STAFF, ADMIN],
      users: [
        { uid: 'staffuid', email: STAFF, role: 'staff' },
        { uid: 'adminuid', email: ADMIN, role: 'admin' },
      ],
      pricing: { ps4: 150, board: 80, pool: 100 },
      tableMode: 'split',
    });
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'sessionLog/row1'), {
        stationId: 'pool-1',
        guestName: 'X',
        durationSec: 60,
        bill: 100,
        remark: '',
        businessDate: '2026-05-24',
        businessMonth: '2026-05',
      });
      await setDoc(doc(ctx.firestore(), 'sessionLog/row2'), {
        stationId: 'pool-1',
        guestName: 'X',
        durationSec: 60,
        bill: 100,
        remark: '',
        businessDate: '2026-05-24',
        businessMonth: '2026-05',
      });
    });
  });

  afterAll(async () => {
    await env.cleanup();
  });

  test('staff can read pricing but cannot write', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(getDoc(doc(db, 'settings/pricing')));
    await assertFails(setDoc(doc(db, 'settings/pricing'), { ps4: 200, board: 80, pool: 100 }));
  });

  test('admin can write pricing', async () => {
    const db = authed(env, ADMIN, 'adminuid').firestore();
    await assertSucceeds(setDoc(doc(db, 'settings/pricing'), { ps4: 200, board: 80, pool: 100 }));
  });

  test('staff can read expense entries but not income', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const base = {
        source: 'manual',
        category: 'Misc',
        amount: 100,
        remark: '',
        businessDate: '2026-05-24',
        businessMonth: '2026-05',
        createdAt: Timestamp.now(),
      };
      await setDoc(doc(ctx.firestore(), 'accounts/spent'), { ...base, type: 'expense' });
      await setDoc(doc(ctx.firestore(), 'accounts/earned'), { ...base, type: 'income' });
    });
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(getDoc(doc(db, 'accounts/spent')));
    await assertFails(getDoc(doc(db, 'accounts/earned')));
    // A list passes only when the query itself is limited to expenses.
    await assertSucceeds(
      getDocs(query(collection(db, 'accounts'), where('type', '==', 'expense'))),
    );
    await assertFails(getDocs(collection(db, 'accounts')));
  });

  test('staff can create a session-source income row', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(
      setDoc(doc(db, 'accounts/abc'), {
        type: 'income',
        source: 'session',
        category: 'pool',
        amount: 100,
        payment: 'cash',
        remark: '',
        sessionLogId: 'logabc',
        businessDate: '2026-05-24',
        businessMonth: '2026-05',
        createdAt: Timestamp.now(),
      }),
    );
  });

  test('staff can log a manual expense', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(
      setDoc(doc(db, 'accounts/xyz'), {
        type: 'expense',
        source: 'manual',
        category: 'Shop maintenance',
        amount: 500,
        payment: 'cash',
        remark: '',
        businessDate: '2026-05-24',
        businessMonth: '2026-05',
        createdAt: Timestamp.now(),
      }),
    );
  });

  test('staff cannot log manual income or a malformed expense', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    const expense = {
      type: 'expense',
      source: 'manual',
      category: 'Misc',
      amount: 200,
      remark: '',
      businessDate: '2026-05-24',
      businessMonth: '2026-05',
      createdAt: Timestamp.now(),
    };
    await assertFails(setDoc(doc(db, 'accounts/inc'), { ...expense, type: 'income' }));
    await assertFails(setDoc(doc(db, 'accounts/zero'), { ...expense, amount: 0 }));
    await assertFails(setDoc(doc(db, 'accounts/link'), { ...expense, sessionLogId: 'log-1' }));
  });

  test('only admin can delete sessionLog rows', async () => {
    await assertFails(
      deleteDoc(doc(authed(env, STAFF, 'staffuid').firestore(), 'sessionLog/row1')),
    );
    await assertSucceeds(
      deleteDoc(doc(authed(env, ADMIN, 'adminuid').firestore(), 'sessionLog/row1')),
    );
  });

  test('staff can update the remark on a sessionLog row but not the bill', async () => {
    const staffDb = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(
      setDoc(doc(staffDb, 'sessionLog/row2'), { remark: 'cash tip' }, { merge: true }),
    );
    await assertFails(setDoc(doc(staffDb, 'sessionLog/row2'), { bill: 50 }, { merge: true }));
  });

  test('staff cannot read or edit whitelist', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertFails(getDoc(doc(db, 'settings/whitelist')));
    await assertFails(
      setDoc(doc(db, 'settings/whitelist'), { emails: [STAFF, ADMIN, 'new@example.com'] }),
    );
  });

  test('admin can edit whitelist', async () => {
    const db = authed(env, ADMIN, 'adminuid').firestore();
    await assertSucceeds(
      setDoc(doc(db, 'settings/whitelist'), { emails: [STAFF, ADMIN, 'new@example.com'] }),
    );
  });

  test('user can read their own profile, cannot read others', async () => {
    const staffDb = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(getDoc(doc(staffDb, 'users/staffuid')));
    await assertFails(getDoc(doc(staffDb, 'users/adminuid')));
  });

  test('admin can read any user profile', async () => {
    const adminDb = authed(env, ADMIN, 'adminuid').firestore();
    await assertSucceeds(getDoc(doc(adminDb, 'users/staffuid')));
  });
});
