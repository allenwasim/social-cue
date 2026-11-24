import { afterAll, beforeAll, describe, test } from 'vitest';
import {
  assertFails,
  assertSucceeds,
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
  updateDoc,
  where,
} from 'firebase/firestore';
import { authed, makeEnv, seed, unauthed } from './setup';

const STAFF = 'staff@example.com';
const ADMIN = 'admin@example.com';
const HOLDER = 'holder@example.com';

const event = (overrides: Record<string, unknown> = {}) => ({
  title: 'Catan tournament',
  date: '2026-11-29',
  startTime: '19:00',
  description: 'Teams of two.',
  link: 'https://instagram.com/thesocialcue_clt',
  published: true,
  createdAt: Timestamp.now(),
  ...overrides,
});

let env: RulesTestEnvironment;

describe('website events', () => {
  beforeAll(async () => {
    env = await makeEnv();
    await seed(env, {
      whitelistEmails: [STAFF, ADMIN, HOLDER],
      users: [
        { uid: 'staffuid', email: STAFF, role: 'staff' },
        { uid: 'adminuid', email: ADMIN, role: 'admin' },
        { uid: 'holderuid', email: HOLDER, role: 'shareholder' },
      ],
    });
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'events/live'), event());
      await setDoc(doc(db, 'events/draft'), event({ title: 'Secret', published: false }));
    });
  });

  afterAll(async () => {
    await env.cleanup();
  });

  test('anyone can read a published event, and list the published ones', async () => {
    const db = unauthed(env).firestore();
    await assertSucceeds(getDoc(doc(db, 'events/live')));
    await assertSucceeds(getDocs(query(collection(db, 'events'), where('published', '==', true))));
  });

  test('drafts stay hidden from visitors, staff and shareholders', async () => {
    await assertFails(getDoc(doc(unauthed(env).firestore(), 'events/draft')));
    await assertFails(getDocs(collection(unauthed(env).firestore(), 'events')));
    await assertFails(getDoc(doc(authed(env, STAFF, 'staffuid').firestore(), 'events/draft')));
    await assertFails(getDoc(doc(authed(env, HOLDER, 'holderuid').firestore(), 'events/draft')));
  });

  test('admins read every event', async () => {
    const db = authed(env, ADMIN, 'adminuid').firestore();
    await assertSucceeds(getDocs(collection(db, 'events')));
  });

  test('only admins add, change or remove events', async () => {
    const staff = authed(env, STAFF, 'staffuid').firestore();
    await assertFails(setDoc(doc(staff, 'events/s1'), event()));
    await assertFails(updateDoc(doc(staff, 'events/live'), { published: false }));
    await assertFails(deleteDoc(doc(staff, 'events/live')));
    await assertFails(setDoc(doc(unauthed(env).firestore(), 'events/v1'), event()));

    const admin = authed(env, ADMIN, 'adminuid').firestore();
    await assertSucceeds(setDoc(doc(admin, 'events/a1'), event()));
    await assertSucceeds(updateDoc(doc(admin, 'events/a1'), { published: false }));
    await assertSucceeds(deleteDoc(doc(admin, 'events/a1')));
  });

  test('past events and events over several days can be added', async () => {
    const admin = authed(env, ADMIN, 'adminuid').firestore();
    await assertSucceeds(
      setDoc(
        doc(admin, 'events/world-cup'),
        event({ title: 'FIFA World Cup screenings', date: '2026-06-11', endDate: '2026-07-19' }),
      ),
    );
    await assertFails(
      setDoc(doc(admin, 'events/backwards'), event({ date: '2026-07-19', endDate: '2026-06-11' })),
    );
    await assertFails(setDoc(doc(admin, 'events/bad-end'), event({ endDate: 'July' })));
  });

  test('a poster the size the panel produces is accepted', async () => {
    const admin = authed(env, ADMIN, 'adminuid').firestore();
    const poster = `data:image/jpeg;base64,${'A'.repeat(280_000)}`;
    await assertSucceeds(setDoc(doc(admin, 'events/poster'), event({ image: poster })));
  });

  test('events must keep the shape the website expects', async () => {
    const admin = authed(env, ADMIN, 'adminuid').firestore();
    const bad = [
      event({ title: '' }),
      event({ title: 'x'.repeat(81) }),
      event({ date: 'next friday' }),
      event({ startTime: '7pm' }),
      event({ link: 'javascript:alert(1)' }),
      event({ link: 'http://example.com' }),
      event({ image: 'https://example.com/poster.jpg' }),
      event({ image: `data:image/jpeg;base64,${'A'.repeat(300_001)}` }),
      event({ published: 'yes' }),
      event({ extra: 'field' }),
      event({ description: 'x'.repeat(601) }),
    ];
    for (const [i, data] of bad.entries()) {
      await assertFails(setDoc(doc(admin, `events/bad${i}`), data));
    }
  });
});
