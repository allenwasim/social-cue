import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
  type RulesTestContext,
} from '@firebase/rules-unit-testing';
import { doc, setDoc, Timestamp, type Firestore } from 'firebase/firestore';

const RULES = readFileSync('firestore.rules', 'utf8');

export async function makeEnv(): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({
    projectId: `rules-test-${randomUUID()}`,
    firestore: { rules: RULES, host: '127.0.0.1', port: 8080 },
  });
}

export interface SeedOptions {
  whitelistEmails?: string[];
  users?: { uid: string; email: string; role: 'staff' | 'admin' | 'shareholder' }[];
  pricing?: { ps4: number; board: number; pool: number };
  tableMode?: 'split' | 'full';
  activeSessionStationIds?: string[];
}

export async function seed(env: RulesTestEnvironment, opts: SeedOptions): Promise<void> {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    if (opts.whitelistEmails) {
      await setDoc(doc(db, 'settings/whitelist'), { emails: opts.whitelistEmails });
    }
    for (const u of opts.users ?? []) {
      await setDoc(doc(db, `users/${u.uid}`), {
        uid: u.uid,
        email: u.email,
        role: u.role,
        createdAt: Timestamp.now(),
      });
    }
    if (opts.pricing) {
      await setDoc(doc(db, 'settings/pricing'), opts.pricing);
    }
    if (opts.tableMode) {
      await setDoc(doc(db, 'settings/tableModes'), { large: opts.tableMode });
    }
    for (const id of opts.activeSessionStationIds ?? []) {
      await setDoc(doc(db, `sessions/${id}`), { stationId: id, status: 'active' });
    }
  });
}

export function authed(env: RulesTestEnvironment, email: string, uid?: string): RulesTestContext {
  return env.authenticatedContext(uid ?? email.replace('@', '_at_'), {
    email,
    email_verified: true,
  });
}

export function unauthed(env: RulesTestEnvironment): RulesTestContext {
  return env.unauthenticatedContext();
}

export type Db = Firestore;
