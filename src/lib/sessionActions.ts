import {
  collection,
  deleteField,
  doc,
  getDocs,
  increment,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  legTimeCharge,
  netElapsedSec,
  priorLegsTotal,
  rateForStation,
  round2,
  sumExtras,
} from './billing';
import { businessDate, businessMonth } from './businessDay';
import { getStation } from './stations';
import type { ExtrasItem, PaymentMethod, Pricing, Session, StockItem, TableMode } from './schemas';

export interface StartSessionInput {
  stationId: string;
  guestId: string;
  guestName: string;
  guestPhone?: string;
  pricing: Pricing;
}

export async function startSession({
  stationId,
  guestId,
  guestName,
  guestPhone,
  pricing,
}: StartSessionInput): Promise<void> {
  const station = getStation(stationId);
  if (!station) throw new Error(`Unknown station: ${stationId}`);

  await setDoc(doc(db, 'sessions', stationId), {
    stationId,
    stationType: station.type,
    guestId,
    guestName,
    ...(guestPhone ? { guestPhone } : {}),
    startTime: serverTimestamp(),
    status: 'active',
    rateSnapshot: rateForStation(stationId, pricing),
    totalSec: 0,
    sessionBill: 0,
    extras: 0,
    extrasItems: [],
    bill: 0,
    minApplied: false,
    pausedSec: 0,
    priorLegs: [],
  });
}

export interface MoveSessionInput {
  fromStationId: string;
  toStationId: string;
  pricing: Pricing;
  nowMs?: number;
}

/**
 * Moves a live session to another station without ending it. The time spent
 * at the current table is banked as a completed leg (pro-rated, no minimum)
 * and carried — along with any extras — to the new station, where the timer
 * restarts at the new station's rate. The final bill at checkout therefore
 * includes every table the guest used.
 */
export async function moveSession({
  fromStationId,
  toStationId,
  pricing,
  nowMs = Date.now(),
}: MoveSessionInput): Promise<void> {
  if (fromStationId === toStationId) throw new Error('Pick a different station');
  const toStation = getStation(toStationId);
  if (!toStation) throw new Error(`Unknown station: ${toStationId}`);

  const fromRef = doc(db, 'sessions', fromStationId);
  const toRef = doc(db, 'sessions', toStationId);

  await runTransaction(db, async (tx) => {
    const fromSnap = await tx.get(fromRef);
    const data = fromSnap.data() as Session | undefined;
    if (!data) throw new Error('Session no longer exists');
    const toSnap = await tx.get(toRef);
    if (toSnap.exists()) throw new Error(`${toStation.label} is occupied`);

    const elapsedSec = netElapsedSec(data.startTime.toMillis(), nowMs, data.pausedSec ?? 0);
    const hasPrior = (data.priorLegs ?? []).length > 0;
    const leg = {
      stationId: data.stationId,
      stationType: data.stationType,
      durationSec: elapsedSec,
      // Minimum only bites on the first game; later legs are pure pro-rated.
      amount: legTimeCharge(elapsedSec, data.rateSnapshot, hasPrior).sessionBill,
    };

    tx.delete(fromRef);
    tx.set(toRef, {
      stationId: toStationId,
      stationType: toStation.type,
      guestId: data.guestId,
      guestName: data.guestName,
      ...(data.guestPhone ? { guestPhone: data.guestPhone } : {}),
      startTime: serverTimestamp(),
      status: 'active',
      rateSnapshot: rateForStation(toStationId, pricing),
      totalSec: 0,
      sessionBill: 0,
      extras: data.extras,
      extrasItems: data.extrasItems,
      bill: 0,
      minApplied: false,
      pausedSec: 0,
      priorLegs: [...(data.priorLegs ?? []), leg],
    });
  });
}

export async function addExtra(stationId: string, item: Omit<ExtrasItem, 'id'>): Promise<void> {
  const id = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`) as string;
  const ref = doc(db, 'sessions', stationId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() as Session | undefined;
    if (!data) throw new Error('Session no longer exists');
    const items = [...data.extrasItems, { id, name: item.name.trim(), amount: item.amount }];
    const extras = sumExtras(items);
    tx.update(ref, { extrasItems: items, extras });
  });
}

export async function removeExtra(stationId: string, itemId: string): Promise<void> {
  const sessionRef = doc(db, 'sessions', stationId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(sessionRef);
    const data = snap.data() as Session | undefined;
    if (!data) throw new Error('Session no longer exists');
    const removed = data.extrasItems.find((i) => i.id === itemId);
    // A snack extra reserved stock when added — read it (before any write) so
    // we can return the units it held.
    const stockRef = removed?.stockItemId ? doc(db, 'stockItems', removed.stockItemId) : null;
    const stockSnap = stockRef ? await tx.get(stockRef) : null;

    const items = data.extrasItems.filter((i) => i.id !== itemId);
    tx.update(sessionRef, { extrasItems: items, extras: sumExtras(items) });
    if (stockRef && stockSnap?.exists()) {
      const stock = stockSnap.data() as StockItem;
      tx.update(stockRef, { quantity: stock.quantity + (removed?.qty ?? 1) });
    }
  });
}

export interface StopSessionInput {
  stationId: string;
  nowMs?: number;
}

/** Freezes the session at its current elapsed time and bill. */
export async function stopSession({
  stationId,
  nowMs = Date.now(),
}: StopSessionInput): Promise<void> {
  const ref = doc(db, 'sessions', stationId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() as Session | undefined;
    if (!data) throw new Error('Session no longer exists');
    const elapsedSec = netElapsedSec(data.startTime.toMillis(), nowMs, data.pausedSec ?? 0);
    const prior = data.priorLegs ?? [];
    const priorAmount = priorLegsTotal(prior);
    const priorSec = prior.reduce((acc, l) => acc + l.durationSec, 0);
    // The final leg only gets the minimum if no earlier game was played.
    const finalLeg = legTimeCharge(elapsedSec, data.rateSnapshot, prior.length > 0);
    // sessionBill is the time charge across every leg; bill adds extras once.
    const sessionBill = round2(priorAmount + finalLeg.sessionBill);
    tx.update(ref, {
      status: 'stopped',
      // Mark when the pause began so resumeSession can bank the idle gap.
      stoppedAt: Timestamp.fromMillis(nowMs),
      totalSec: elapsedSec + priorSec,
      sessionBill,
      bill: round2(sessionBill + data.extras),
      minApplied: finalLeg.minApplied,
    });
  });
}

/**
 * Re-arms a stopped session. The interval it spent stopped is banked into
 * `pausedSec` so the timer continues from where it froze rather than charging
 * for the pause. `startTime` is left untouched so receipts show the real start.
 */
export async function resumeSession(stationId: string, nowMs = Date.now()): Promise<void> {
  const ref = doc(db, 'sessions', stationId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() as Session | undefined;
    if (!data) throw new Error('Session no longer exists');
    const stoppedMs = data.stoppedAt?.toMillis();
    const gapSec = stoppedMs ? Math.max(0, Math.floor((nowMs - stoppedMs) / 1000)) : 0;
    tx.update(ref, {
      status: 'active',
      pausedSec: (data.pausedSec ?? 0) + gapSec,
      stoppedAt: deleteField(),
    });
  });
}

export interface CheckoutInput {
  stationId: string;
  payment: PaymentMethod;
  /** Optional manual override of the final bill. */
  finalBill?: number;
  /** Cash / online split, required (and summing to the bill) when mixed. */
  cashAmount?: number;
  onlineAmount?: number;
  remark?: string;
  /** When the splittable table's mode matters for analytics. */
  tableMode?: TableMode;
}

/**
 * Closes a session: writes a sessionLog entry, writes the matching accounts
 * income row, and deletes the live session doc. Runs as a transaction so the
 * three writes succeed or fail together.
 */
export async function checkoutSession({
  stationId,
  payment,
  finalBill,
  cashAmount,
  onlineAmount,
  remark = '',
  tableMode,
}: CheckoutInput): Promise<string> {
  const sessionRef = doc(db, 'sessions', stationId);
  const logRef = doc(collection(db, 'sessionLog'));
  const accountRef = doc(collection(db, 'accounts'));

  const station = getStation(stationId);
  if (!station) throw new Error(`Unknown station: ${stationId}`);

  // Only persist a split for mixed payments, and only when both halves are
  // present — keeps single-method rows clean of stray zero fields.
  const splitFields =
    payment === 'mixed' && cashAmount != null && onlineAmount != null
      ? { cashAmount: round2(cashAmount), onlineAmount: round2(onlineAmount) }
      : {};

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(sessionRef);
    const data = snap.data() as Session | undefined;
    if (!data) throw new Error('Session no longer exists');
    if (data.status !== 'stopped') {
      throw new Error('Stop the session before checking out');
    }

    const endTime = Timestamp.now();
    const bill = finalBill ?? data.bill;
    const businessDay = businessDate(endTime.toDate());
    const businessMo = businessMonth(endTime.toDate());

    const logPayload = {
      stationId,
      stationType: station.type,
      guestId: data.guestId,
      guestName: data.guestName,
      ...(data.guestPhone ? { guestPhone: data.guestPhone } : {}),
      startTime: data.startTime,
      endTime,
      durationSec: data.totalSec,
      rateSnapshot: data.rateSnapshot,
      sessionBill: data.sessionBill,
      extras: data.extras,
      extrasItems: data.extrasItems,
      bill,
      minApplied: data.minApplied,
      payment,
      ...splitFields,
      remark,
      businessDate: businessDay,
      businessMonth: businessMo,
      ...(tableMode && station.isLarge ? { tableMode } : {}),
      ...(data.priorLegs && data.priorLegs.length > 0
        ? {
            legs: [
              ...data.priorLegs,
              {
                stationId: data.stationId,
                stationType: data.stationType,
                durationSec: data.totalSec - data.priorLegs.reduce((a, l) => a + l.durationSec, 0),
                amount: round2(data.sessionBill - priorLegsTotal(data.priorLegs)),
              },
            ],
          }
        : {}),
    };

    const movedTables = (data.priorLegs?.length ?? 0) > 0;
    const accountPayload = {
      type: 'income' as const,
      source: 'session' as const,
      // A session that moved tables is logged as "multiple" so the ledger
      // shows it spanned more than one station.
      category: movedTables ? 'multiple' : station.type,
      amount: bill,
      payment,
      ...splitFields,
      remark,
      sessionLogId: logRef.id,
      businessDate: businessDay,
      businessMonth: businessMo,
      createdAt: serverTimestamp(),
    };

    // Tally snacks drawn from stock, then check which snack types still exist
    // — all transaction reads must precede the first write, and updating a
    // deleted type's soldCount would throw and wedge the checkout forever.
    const soldByItem = new Map<string, number>();
    for (const item of data.extrasItems) {
      if (!item.stockItemId) continue;
      soldByItem.set(item.stockItemId, (soldByItem.get(item.stockItemId) ?? 0) + (item.qty ?? 1));
    }
    const stockIds = [...soldByItem.keys()];
    const stockSnaps = await Promise.all(stockIds.map((id) => tx.get(doc(db, 'stockItems', id))));
    const existingStock = new Set(stockIds.filter((_, i) => stockSnaps[i]?.exists()));

    // Record each snack as a sale movement (inventory was already decremented
    // when it was added to the session). This is what the stock analytics
    // read; the bill itself stays the single accounts row.
    for (const item of data.extrasItems) {
      if (!item.stockItemId) continue;
      tx.set(doc(collection(db, 'stockMovements')), {
        stockItemId: item.stockItemId,
        name: item.name,
        type: 'sale' as const,
        qty: item.qty ?? 1,
        ...(item.unitPrice != null ? { unitPrice: item.unitPrice } : {}),
        amount: item.amount,
        source: 'session' as const,
        sessionLogId: logRef.id,
        businessDate: businessDay,
        businessMonth: businessMo,
        createdAt: serverTimestamp(),
      });
    }
    // Popularity tally for "most sold first" ordering — one update per snack
    // type that still exists.
    for (const [stockItemId, qty] of soldByItem) {
      if (!existingStock.has(stockItemId)) continue;
      tx.update(doc(db, 'stockItems', stockItemId), { soldCount: increment(qty) });
    }

    tx.set(logRef, logPayload);
    tx.set(accountRef, accountPayload);
    tx.delete(sessionRef);
  });

  return logRef.id;
}

/**
 * Deletes a session without writing log/accounts. Admin recovery only. Any
 * snacks reserved from stock as extras are returned to inventory first so a
 * discarded session never silently eats stock.
 */
export async function discardSession(stationId: string): Promise<void> {
  const sessionRef = doc(db, 'sessions', stationId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(sessionRef);
    const data = snap.data() as Session | undefined;
    if (!data) return;
    const stockExtras = data.extrasItems.filter((i) => i.stockItemId);
    const refs = stockExtras.map((i) => doc(db, 'stockItems', i.stockItemId!));
    const snaps = await Promise.all(refs.map((r) => tx.get(r)));
    stockExtras.forEach((extra, idx) => {
      const s = snaps[idx];
      const ref = refs[idx];
      if (s?.exists() && ref) {
        const stock = s.data() as StockItem;
        tx.update(ref, { quantity: stock.quantity + (extra.qty ?? 1) });
      }
    });
    tx.delete(sessionRef);
  });
}

/**
 * Deletes a `sessionLog/{id}` row and the matching session-source row in
 * `accounts/*` (linked by `sessionLogId`). Both writes go in one transaction
 * so the ledger never holds an orphan income entry. Admin-only by rules.
 */
export async function deleteSessionLogEntry(sessionLogId: string): Promise<void> {
  const accountsSnap = await getDocs(
    query(collection(db, 'accounts'), where('sessionLogId', '==', sessionLogId)),
  );
  const batch = writeBatch(db);
  batch.delete(doc(db, 'sessionLog', sessionLogId));
  accountsSnap.forEach((d) => {
    batch.delete(doc(db, 'accounts', d.id));
  });
  await batch.commit();
}

/**
 * Corrects the final bill on a `sessionLog/{id}` row and mirrors the new
 * amount onto the linked `accounts` row (matched by `sessionLogId`) in one
 * batch, so the ledger total always equals the log total. Admin-only by rules.
 */
export async function updateSessionLogAmount(sessionLogId: string, amount: number): Promise<void> {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Amount must be a non-negative number');
  }
  const accountsSnap = await getDocs(
    query(collection(db, 'accounts'), where('sessionLogId', '==', sessionLogId)),
  );
  const batch = writeBatch(db);
  batch.update(doc(db, 'sessionLog', sessionLogId), { bill: amount });
  accountsSnap.forEach((d) => {
    batch.update(doc(db, 'accounts', d.id), { amount });
  });
  await batch.commit();
}

/**
 * Corrects the amount on an `accounts` row. For session-source rows the new
 * amount is mirrored back onto the linked `sessionLog` row's bill — the two
 * collections must never disagree about what a session earned.
 */
export async function updateAccountAmount(
  account: { id: string; sessionLogId?: string | undefined },
  amount: number,
): Promise<void> {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Amount must be a non-negative number');
  }
  const batch = writeBatch(db);
  batch.update(doc(db, 'accounts', account.id), { amount });
  if (account.sessionLogId) {
    batch.update(doc(db, 'sessionLog', account.sessionLogId), { bill: amount });
  }
  await batch.commit();
}
