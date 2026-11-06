import { beforeAll, afterAll, test } from 'vitest';
import {
  assertSucceeds,
  assertFails,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { makeEnv, seed, authed } from './setup';
let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await makeEnv();
  await seed(env, {
    whitelistEmails: ['viewer@example.com'],
    users: [{ uid: 'viewer', email: 'viewer@example.com', role: 'shareholder' }],
  });
});
afterAll(async () => {
  await env.cleanup();
});
test('shareholder can read operational reports but cannot mutate any collection', async () => {
  const db = authed(env, 'viewer@example.com', 'viewer').firestore();
  for (const path of [
    'accounts/a',
    'sessionLog/a',
    'sessions/a',
    'stockItems/a',
    'stockMovements/a',
    'guests/a',
    'settings/pricing',
    'settings/tableModes',
    'settings/shopStatus',
    'games/a',
  ]) {
    await assertSucceeds(getDoc(doc(db, path)));
    await assertFails(setDoc(doc(db, path), { amount: 100, source: 'session' }));
    await assertFails(deleteDoc(doc(db, path)));
  }
  await assertFails(setDoc(doc(db, 'public/floorStatus'), { stations: [] }));
  await assertFails(setDoc(doc(db, 'users/viewer'), { role: 'admin' }, { merge: true }));
  await assertFails(getDoc(doc(db, 'settings/whitelist')));
});
