import { afterAll, beforeAll, describe, test } from 'vitest';
import {
  assertSucceeds,
  assertFails,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, Timestamp } from 'firebase/firestore';
import { authed, makeEnv, seed } from './setup';

const STAFF = 'staff@example.com';
const ADMIN = 'admin@example.com';

let env: RulesTestEnvironment;

describe('stock items & movements', () => {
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
      await setDoc(doc(ctx.firestore(), 'stockItems/pepsi'), {
        name: 'Pepsi 500ml',
        price: 40,
        quantity: 10,
        order: 0,
        archived: false,
        createdAt: Timestamp.now(),
      });
    });
  });

  afterAll(async () => {
    await env.cleanup();
  });

  test('staff can read snack items', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(getDoc(doc(db, 'stockItems/pepsi')));
  });

  test('staff can create a snack type but cannot delete one', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(
      setDoc(doc(db, 'stockItems/lays'), {
        name: 'Lays',
        price: 20,
        quantity: 0,
        order: 1,
        archived: false,
        createdAt: Timestamp.now(),
      }),
    );
    await assertFails(deleteDoc(doc(db, 'stockItems/pepsi')));
  });

  test('admin can create and delete a snack type', async () => {
    const db = authed(env, ADMIN, 'adminuid').firestore();
    await assertSucceeds(
      setDoc(doc(db, 'stockItems/cola'), {
        name: 'Cola',
        price: 30,
        quantity: 5,
        order: 2,
        archived: false,
        createdAt: Timestamp.now(),
      }),
    );
    await assertSucceeds(deleteDoc(doc(db, 'stockItems/cola')));
  });

  test('staff can update quantity (restock / sell)', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(updateDoc(doc(db, 'stockItems/pepsi'), { quantity: 12 }));
  });

  test('staff can append a stock movement but not edit one', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(
      setDoc(doc(db, 'stockMovements/m1'), {
        stockItemId: 'pepsi',
        name: 'Pepsi 500ml',
        type: 'sale',
        qty: 1,
        amount: 40,
        source: 'standalone',
        businessDate: '2026-05-24',
        businessMonth: '2026-05',
        createdAt: Timestamp.now(),
      }),
    );
    await assertFails(updateDoc(doc(db, 'stockMovements/m1'), { qty: 99 }));
  });

  test('only admin can delete a stock movement', async () => {
    await assertFails(
      deleteDoc(doc(authed(env, STAFF, 'staffuid').firestore(), 'stockMovements/m1')),
    );
    await assertSucceeds(
      deleteDoc(doc(authed(env, ADMIN, 'adminuid').firestore(), 'stockMovements/m1')),
    );
  });

  test('staff can create a stock-source income row', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(
      setDoc(doc(db, 'accounts/stocksale1'), {
        type: 'income',
        source: 'stock',
        category: 'stock',
        amount: 80,
        payment: 'cash',
        remark: 'Pepsi 500ml × 2',
        businessDate: '2026-05-24',
        businessMonth: '2026-05',
        createdAt: Timestamp.now(),
      }),
    );
  });

  test('staff can book a stock loss: the shelf count drops and a loss entry is kept', async () => {
    const db = authed(env, STAFF, 'staffuid').firestore();
    await assertSucceeds(updateDoc(doc(db, 'stockItems/pepsi'), { quantity: 9 }));
    await assertSucceeds(
      setDoc(doc(db, 'stockMovements/loss1'), {
        stockItemId: 'pepsi',
        name: 'Pepsi 500ml',
        type: 'loss',
        qty: 1,
        delta: -1,
        unitPrice: 40,
        unitCost: 22,
        amount: 22,
        note: 'Pool 2, not on the bill',
        source: 'manual',
        businessDate: '2026-11-24',
        businessMonth: '2026-11',
        createdAt: Timestamp.now(),
      }),
    );
    await assertFails(
      updateDoc(doc(db, 'stockMovements/loss1'), { qty: 2, amount: 44, delta: -2 }),
    );
    await assertSucceeds(
      updateDoc(doc(authed(env, ADMIN, 'adminuid').firestore(), 'stockMovements/loss1'), {
        qty: 2,
        amount: 44,
        delta: -2,
      }),
    );
  });
});
