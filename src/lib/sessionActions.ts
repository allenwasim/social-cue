import {
  collection,
  deleteField,
  doc,
  getDocs,
  getDoc,
  updateDoc,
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
  carriedCharges,
  legTimeCharge,
  pricedExtras,
  sessionElapsedSec,
  netElapsedSec,
  priorLegsTotal,
  rateForStation,
  round2,
  skipMinimumFor,
  sumExtras,
} from './billing';
import { businessDate, businessMonth } from './businessDay';
import { getStation } from './stations';
import { sessionLogSchema, sessionSchema } from './schemas';
import type {
  ExtrasItem,
  PaymentMethod,
  Pricing,
  Session,
  SessionLog,
  StockItem,
  TableMode,
} from './schemas';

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
    // Minimum only bites on the first game; later legs are pure pro-rated.
    const charge = legTimeCharge(elapsedSec, data.rateSnapshot, skipMinimumFor(data));
    const leg = {
      stationId: data.stationId,
      stationType: data.stationType,
      durationSec: elapsedSec,
      amount: charge.sessionBill,
      ...(charge.minApplied ? { minApplied: true } : {}),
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

export interface AddTableInput {
  fromStationId: string;
  toStationId: string;
  pricing: Pricing;
}

/**
 * Opens a second (or third…) table for the same party WITHOUT closing the
 * first: both sessions run their own timers and the party settles one
 * combined bill at checkout. The first table keeps the 30-minute minimum;
 * added tables bill pure pro-rated time (same rule as moved legs).
 */
export async function addTable({
  fromStationId,
  toStationId,
  pricing,
}: AddTableInput): Promise<void> {
  if (fromStationId === toStationId) throw new Error('Pick a different station');
  const toStation = getStation(toStationId);
  if (!toStation) throw new Error(`Unknown station: ${toStationId}`);

  const fromRef = doc(db, 'sessions', fromStationId);
  const toRef = doc(db, 'sessions', toStationId);

  await runTransaction(db, async (tx) => {
    const fromSnap = await tx.get(fromRef);
    const data = fromSnap.data() as Session | undefined;
    if (!data) throw new Error('Session no longer exists');
    if (data.status !== 'active') throw new Error('Continue the session before adding a table');
    const toSnap = await tx.get(toRef);
    if (toSnap.exists()) throw new Error(`${toStation.label} is occupied`);

    const groupId = data.groupId ?? newExtraId();
    if (!data.groupId) {
      tx.update(fromRef, { groupId, groupPrimary: true });
    }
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
      extras: 0,
      extrasItems: [],
      bill: 0,
      minApplied: false,
      pausedSec: 0,
      priorLegs: [],
      groupId,
      groupPrimary: false,
    });
  });
}

function newExtraId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export interface CloseTableInput {
  /** The table being closed and freed for other guests. */
  stationId: string;
  /** A still-active table of the same party that inherits the charge. */
  intoStationId: string;
  nowMs?: number;
}

/**
 * Closes one table of a multi-table party WITHOUT settling: its time charge
 * (and any snacks it ordered) are banked as a leg on another table of the
 * party, and the closed table frees up for other guests immediately. The
 * combined bill still settles from the party's last table.
 */
export async function closeTable({
  stationId,
  intoStationId,
  nowMs = Date.now(),
}: CloseTableInput): Promise<void> {
  if (stationId === intoStationId) throw new Error('Pick a different station');
  const sourceRef = doc(db, 'sessions', stationId);
  const targetRef = doc(db, 'sessions', intoStationId);

  await runTransaction(db, async (tx) => {
    const sourceSnap = await tx.get(sourceRef);
    const source = sourceSnap.data() as Session | undefined;
    if (!source) throw new Error('Session no longer exists');
    const targetSnap = await tx.get(targetRef);
    const target = targetSnap.data() as Session | undefined;
    if (!target) throw new Error('The receiving table has no session');
    if (!source.groupId || source.groupId !== target.groupId) {
      throw new Error('Those tables are not part of the same party');
    }
    if (target.status !== 'active') {
      throw new Error('The receiving table is stopped — continue it first');
    }

    // A running table banks its live charge; a stopped one its frozen bill.
    const priorSec = (source.priorLegs ?? []).reduce((acc, l) => acc + l.durationSec, 0);
    const priorAmount = priorLegsTotal(source.priorLegs ?? []);
    let legSec: number;
    let legAmount: number;
    let legMin: boolean;
    let endMs: number;
    if (source.status === 'stopped') {
      legSec = Math.max(0, source.totalSec - priorSec);
      legAmount = round2(source.sessionBill - priorAmount);
      legMin = source.minApplied;
      endMs = source.stoppedAt?.toMillis() ?? nowMs;
    } else {
      legSec = netElapsedSec(source.startTime.toMillis(), nowMs, source.pausedSec ?? 0);
      const charge = legTimeCharge(legSec, source.rateSnapshot, skipMinimumFor(source));
      legAmount = charge.sessionBill;
      legMin = charge.minApplied;
      endMs = nowMs;
    }
    const leg = {
      stationId: source.stationId,
      stationType: source.stationType,
      durationSec: legSec,
      amount: legAmount,
      startMs: source.startTime.toMillis(),
      endMs,
      ...(legMin ? { minApplied: true } : {}),
    };

    const extrasItems = [
      ...target.extrasItems,
      ...pricedExtras(source, nowMs).map((item) => {
        const frozen = { ...item };
        delete frozen.personStartSec;
        return frozen;
      }),
    ];
    tx.update(targetRef, {
      priorLegs: [...(target.priorLegs ?? []), ...(source.priorLegs ?? []), leg],
      extrasItems,
      extras: sumExtras(extrasItems),
    });
    tx.delete(sourceRef);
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
    tx.update(ref, {
      extrasItems: items,
      extras,
      // A stopped table's bill is frozen — keep it honest when snacks change.
      ...(data.status === 'stopped' ? { bill: round2(data.sessionBill + extras) } : {}),
    });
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
    const extras = sumExtras(items);
    tx.update(sessionRef, {
      extrasItems: items,
      extras,
      ...(data.status === 'stopped' ? { bill: round2(data.sessionBill + extras) } : {}),
    });
    if (stockRef && stockSnap?.exists()) {
      const stock = stockSnap.data() as StockItem;
      tx.update(stockRef, { quantity: stock.quantity + (removed?.qty ?? 1) });
    }
  });
}

export interface StopSessionInput {
  stationId: string;
  /** Other tables of the same party — frozen together so the bill is whole. */
  linkedStationIds?: string[];
  nowMs?: number;
}

/** Freezes the session (and any linked tables) at the current time and bill. */
export async function stopSession({
  stationId,
  linkedStationIds = [],
  nowMs = Date.now(),
}: StopSessionInput): Promise<void> {
  const stationIds = [stationId, ...linkedStationIds];
  await runTransaction(db, async (tx) => {
    const snaps = await Promise.all(stationIds.map((id) => tx.get(doc(db, 'sessions', id))));
    for (let i = 0; i < stationIds.length; i += 1) {
      const raw = snaps[i]?.data();
      const id = stationIds[i]!;
      if (!raw) throw new Error('Session no longer exists');
      // Apply the same legacy-field defaults used by the live session readers.
      const parsed = sessionSchema.safeParse({ ...raw, stationId: id });
      if (!parsed.success) throw new Error(`Could not stop ${id}: session data is invalid`);
      const data = parsed.data;
      if (data.status !== 'active') continue; // already frozen — idempotent
      const elapsedSec = netElapsedSec(data.startTime.toMillis(), nowMs, data.pausedSec ?? 0);
      const prior = data.priorLegs ?? [];
      const priorAmount = priorLegsTotal(prior);
      const priorSec = prior.reduce((acc, l) => acc + l.durationSec, 0);
      // The minimum only bites on the party's first game — see skipMinimumFor.
      const finalLeg = legTimeCharge(elapsedSec, data.rateSnapshot, skipMinimumFor(data));
      // sessionBill is the time charge across every leg; bill adds extras once.
      const sessionBill = round2(priorAmount + finalLeg.sessionBill);
      const extrasItems = pricedExtras(data, nowMs);
      const extras = round2(data.extras + sumExtras(extrasItems) - sumExtras(data.extrasItems));
      tx.update(doc(db, 'sessions', id), {
        status: 'stopped',
        // When the table stopped — printed as the leg's end time on bills.
        stoppedAt: Timestamp.fromMillis(nowMs),
        totalSec: elapsedSec + priorSec,
        sessionBill,
        extrasItems,
        extras,
        bill: round2(sessionBill + extras),
        minApplied: finalLeg.minApplied,
      });
    }
  });
}

/**
 * Re-arms a stopped session, banking the paused interval exactly once.
 * The original start time stays intact for receipts. Transaction retries and
 * repeated resume requests cannot charge or subtract the same pause twice.
 */
export async function resumeSession(
  stationId: string,
  linkedStationIds: string[] = [],
  nowMs = Date.now(),
): Promise<void> {
  const stationIds = [stationId, ...linkedStationIds];
  await runTransaction(db, async (tx) => {
    const snaps = await Promise.all(stationIds.map((id) => tx.get(doc(db, 'sessions', id))));
    for (let i = 0; i < stationIds.length; i += 1) {
      const data = snaps[i]?.data() as Session | undefined;
      if (!data) throw new Error('Session no longer exists');
      if (data.status === 'active') continue; // idempotent across the party
      tx.update(doc(db, 'sessions', stationIds[i]!), {
        status: 'active',
        pausedSec:
          (data.pausedSec ?? 0) +
          (data.stoppedAt ? Math.max(0, (nowMs - data.stoppedAt.toMillis()) / 1000) : 0),
        stoppedAt: deleteField(),
      });
    }
  });
}

export interface CheckoutInput {
  stationId: string;
  /** Other tables of the same party — settled into the same log entry. */
  linkedStationIds?: string[];
  /** Required unless `payLater` — how the guest paid. */
  payment?: PaymentMethod;
  /**
   * Frees the tables and logs the session with the bill still owed; no
   * accounts row is written until the entry is settled from the session log.
   */
  payLater?: boolean;
  /** Optional manual override of the final bill. */
  finalBill?: number;
  /** Cash / online split, required (and summing to the bill) when mixed. */
  cashAmount?: number | undefined;
  onlineAmount?: number | undefined;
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
  linkedStationIds = [],
  payment,
  payLater = false,
  finalBill,
  cashAmount,
  onlineAmount,
  remark = '',
  tableMode,
}: CheckoutInput): Promise<string> {
  if (!payLater && !payment) throw new Error('Pick a payment method or pay later');
  const logRef = doc(collection(db, 'sessionLog'));
  const accountRef = doc(collection(db, 'accounts'));

  const station = getStation(stationId);
  if (!station) throw new Error(`Unknown station: ${stationId}`);
  const stationIds = [stationId, ...linkedStationIds];

  // Only persist a split for mixed payments, and only when both halves are
  // present — keeps single-method rows clean of stray zero fields.
  const splitFields =
    payment === 'mixed' && cashAmount != null && onlineAmount != null
      ? { cashAmount: round2(cashAmount), onlineAmount: round2(onlineAmount) }
      : {};

  await runTransaction(db, async (tx) => {
    const snaps = await Promise.all(stationIds.map((id) => tx.get(doc(db, 'sessions', id))));
    const docs: Session[] = [];
    for (const snap of snaps) {
      const data = snap.data() as Session | undefined;
      if (!data) throw new Error('Session no longer exists');
      if (data.status !== 'stopped') {
        throw new Error('Stop the session before checking out');
      }
      docs.push(data);
    }
    // The party's first table leads the log; added tables follow by start time.
    docs.sort(
      (a, b) =>
        Number(b.groupPrimary === true) - Number(a.groupPrimary === true) ||
        a.startTime.toMillis() - b.startTime.toMillis(),
    );
    const primary = docs[0]!;

    const endTime = Timestamp.now();
    const businessDay = businessDate(endTime.toDate());
    const businessMo = businessMonth(endTime.toDate());

    // Combined figures across every table of the party (a single table is
    // just a party of one — same math).
    const sessionBill = round2(docs.reduce((acc, d) => acc + d.sessionBill, 0));
    const extrasItems = docs.flatMap((d) => d.extrasItems);
    const extras = sumExtras(extrasItems);
    const totalSec = docs.reduce((acc, d) => acc + d.totalSec, 0);
    const bill = finalBill ?? round2(sessionBill + extras);

    // One leg per table (plus any legs banked by mid-session moves). Direct
    // legs carry wall-clock bounds so the log and bill can show 7:10 → 9:05.
    const legs = docs.flatMap((d) => {
      const priorSec = (d.priorLegs ?? []).reduce((acc, l) => acc + l.durationSec, 0);
      return [
        ...(d.priorLegs ?? []),
        {
          stationId: d.stationId,
          stationType: d.stationType,
          durationSec: d.totalSec - priorSec,
          amount: round2(d.sessionBill - priorLegsTotal(d.priorLegs ?? [])),
          startMs: d.startTime.toMillis(),
          ...(d.stoppedAt ? { endMs: d.stoppedAt.toMillis() } : {}),
          ...(d.minApplied ? { minApplied: true } : {}),
        },
      ];
    });
    const multiTable = legs.length > 1;

    const logPayload = {
      stationId: primary.stationId,
      stationType: primary.stationType,
      guestId: primary.guestId,
      guestName: primary.guestName,
      ...(primary.guestPhone ? { guestPhone: primary.guestPhone } : {}),
      startTime: primary.startTime,
      endTime,
      durationSec: totalSec,
      rateSnapshot: primary.rateSnapshot,
      sessionBill,
      extras,
      extrasItems,
      bill,
      minApplied: docs.some((d) => d.minApplied),
      // Pay-later entries carry a pending flag instead of a payment method;
      // the accounts row is written when the bill is settled from the log.
      ...(payLater ? { pending: true } : { payment, ...splitFields }),
      remark,
      businessDate: businessDay,
      businessMonth: businessMo,
      ...(tableMode && docs.some((d) => getStation(d.stationId)?.isLarge) ? { tableMode } : {}),
      ...(multiTable ? { legs } : {}),
    };

    const accountPayload = payLater
      ? null
      : {
          type: 'income' as const,
          source: 'session' as const,
          // A session that spanned tables (moved or concurrent) is logged as
          // "multiple" so the ledger shows it wasn't a single station.
          category: multiTable ? 'multiple' : station.type,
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
    for (const item of extrasItems) {
      if (!item.stockItemId) continue;
      soldByItem.set(item.stockItemId, (soldByItem.get(item.stockItemId) ?? 0) + (item.qty ?? 1));
    }
    const stockIds = [...soldByItem.keys()];
    const stockSnaps = await Promise.all(stockIds.map((id) => tx.get(doc(db, 'stockItems', id))));
    const existingStock = new Set(stockIds.filter((_, i) => stockSnaps[i]?.exists()));

    // Record each snack as a sale movement (inventory was already decremented
    // when it was added to the session). This is what the stock analytics
    // read; the bill itself stays the single accounts row.
    for (const item of extrasItems) {
      if (!item.stockItemId) continue;
      tx.set(doc(collection(db, 'stockMovements')), {
        stockItemId: item.stockItemId,
        name: item.name,
        type: 'sale' as const,
        qty: item.qty ?? 1,
        ...(item.unitPrice != null ? { unitPrice: item.unitPrice } : {}),
        ...(item.unitCost != null ? { unitCost: item.unitCost } : {}),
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
    if (accountPayload) tx.set(accountRef, accountPayload);
    for (const id of stationIds) {
      tx.delete(doc(db, 'sessions', id));
    }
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

export interface SettleInput {
  payment: PaymentMethod;
  /** What the guest actually paid, when it differs from the bill owed. */
  amount?: number | undefined;
  cashAmount?: number | undefined;
  onlineAmount?: number | undefined;
}

/**
 * Settles a pay-later session-log entry: records how the guest finally paid
 * and writes the accounts income row that checkout deferred. Revenue lands on
 * the session's own business day so the log and the ledger tell one story.
 * A settled `amount` replaces the bill, so the entry and the ledger agree.
 */
export async function settleSessionLog(
  log: SessionLog,
  { payment, amount = log.bill, cashAmount, onlineAmount }: SettleInput,
): Promise<void> {
  if (!log.pending) throw new Error('This bill is already settled');
  if (!Number.isFinite(amount) || amount < 0) throw new Error('Enter a valid amount');
  const bill = round2(amount);
  if (payment === 'mixed') {
    if (cashAmount == null || onlineAmount == null || cashAmount < 0 || onlineAmount < 0) {
      throw new Error('Mixed payments need the cash / online split');
    }
    if (round2(cashAmount + onlineAmount) !== bill) {
      throw new Error('Cash + online must add up to the bill');
    }
  }
  const splitFields =
    payment === 'mixed' && cashAmount != null && onlineAmount != null
      ? { cashAmount: round2(cashAmount), onlineAmount: round2(onlineAmount) }
      : {};

  const batch = writeBatch(db);
  batch.update(doc(db, 'sessionLog', log.id), {
    bill,
    payment,
    ...splitFields,
    pending: deleteField(),
  });
  batch.set(doc(collection(db, 'accounts')), {
    type: 'income' as const,
    source: 'session' as const,
    category: (log.legs?.length ?? 0) > 1 ? 'multiple' : log.stationType,
    amount: bill,
    payment,
    ...splitFields,
    remark: log.remark,
    sessionLogId: log.id,
    businessDate: log.businessDate,
    businessMonth: log.businessMonth,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export interface ContinuePendingInput {
  log: SessionLog;
  toStationId: string;
  pricing: Pricing;
}

/**
 * Puts a guest with an unpaid bill back on a table instead of settling: a new
 * session starts on `toStationId` carrying the earlier tables and snacks (see
 * {@link carriedCharges}), and the unpaid entry is removed so the whole visit
 * settles once at checkout and is never counted twice.
 *
 * Staff may only delete an unpaid entry that names the table it is moving to
 * and that the same write hands to that table, so the entry is tagged first
 * and the move then happens in one transaction. A failed move (the table was
 * taken) leaves the entry unpaid, as before.
 */
export async function continuePendingSession({
  log,
  toStationId,
  pricing,
}: ContinuePendingInput): Promise<void> {
  if (!log.pending) throw new Error('This bill is already settled');
  const toStation = getStation(toStationId);
  if (!toStation) throw new Error(`Unknown station: ${toStationId}`);

  const logRef = doc(db, 'sessionLog', log.id);
  const toRef = doc(db, 'sessions', toStationId);
  await updateDoc(logRef, { continuedTo: toStationId });

  await runTransaction(db, async (tx) => {
    const logSnap = await tx.get(logRef);
    const parsed = sessionLogSchema.safeParse({ ...logSnap.data(), id: log.id });
    if (!parsed.success || !parsed.data.pending) {
      throw new Error('This bill is no longer unpaid');
    }
    const toSnap = await tx.get(toRef);
    if (toSnap.exists()) throw new Error(`${toStation.label} is occupied`);

    const current = parsed.data;
    const { priorLegs, extrasItems, extras } = carriedCharges(current);
    tx.set(toRef, {
      stationId: toStationId,
      stationType: toStation.type,
      guestId: current.guestId,
      guestName: current.guestName,
      ...(current.guestPhone ? { guestPhone: current.guestPhone } : {}),
      startTime: serverTimestamp(),
      status: 'active',
      rateSnapshot: rateForStation(toStationId, pricing),
      totalSec: 0,
      sessionBill: 0,
      extras,
      extrasItems,
      bill: 0,
      minApplied: false,
      pausedSec: 0,
      priorLegs,
      carriedLogId: current.id,
    });
    tx.delete(logRef);
  });
}

export interface ManualSessionInput {
  stationId: string;
  /** Links to a real guest when one was picked; free-text names get 'manual'. */
  guestId?: string | undefined;
  guestName: string;
  guestPhone?: string | undefined;
  startTime: Date;
  endTime: Date;
  /** What the guest actually paid — entered, not computed. */
  amount: number;
  rate: number;
  payment?: PaymentMethod | undefined;
  payLater?: boolean;
  remark?: string;
}

/**
 * Logs a session that was never rung up through the floor — a table staff
 * forgot to start, or one played while the app was unavailable. Writes the
 * same shapes checkout would (bill + matching income row, or a pending bill
 * when paid later) in one batch, and books it on the business day its end
 * time falls in, so the ledger and the log agree.
 */
export async function addManualSessionLog({
  stationId,
  guestId,
  guestName,
  guestPhone,
  startTime,
  endTime,
  amount,
  rate,
  payment,
  payLater = false,
  remark = '',
}: ManualSessionInput): Promise<string> {
  const station = getStation(stationId);
  if (!station) throw new Error(`Unknown station: ${stationId}`);
  if (!guestName.trim()) throw new Error('Enter the guest name');
  if (!Number.isFinite(amount) || amount < 0) throw new Error('Enter a valid amount');
  if (endTime.getTime() <= startTime.getTime()) throw new Error('End time must be after the start');
  if (!payLater && !payment) throw new Error('Pick a payment method or mark it pay later');

  const durationSec = Math.round((endTime.getTime() - startTime.getTime()) / 1000);
  const businessDay = businessDate(endTime);
  const businessMo = businessMonth(endTime);
  const logRef = doc(collection(db, 'sessionLog'));

  const batch = writeBatch(db);
  batch.set(logRef, {
    stationId,
    stationType: station.type,
    guestId: guestId ?? 'manual',
    guestName: guestName.trim(),
    ...(guestPhone ? { guestPhone } : {}),
    startTime: Timestamp.fromDate(startTime),
    endTime: Timestamp.fromDate(endTime),
    durationSec,
    rateSnapshot: rate,
    sessionBill: round2(amount),
    extras: 0,
    extrasItems: [],
    bill: round2(amount),
    minApplied: false,
    ...(payLater ? { pending: true } : { payment }),
    remark,
    businessDate: businessDay,
    businessMonth: businessMo,
  });

  if (!payLater) {
    batch.set(doc(collection(db, 'accounts')), {
      type: 'income' as const,
      source: 'session' as const,
      category: station.type,
      amount: round2(amount),
      payment,
      remark,
      sessionLogId: logRef.id,
      businessDate: businessDay,
      businessMonth: businessMo,
      createdAt: serverTimestamp(),
    });
  }

  await batch.commit();
  return logRef.id;
}

/**
 * Writes the income row a settled bill should already have. Used by the books
 * check to repair a log whose accounts row never landed (an interrupted
 * checkout, or a write refused while the project was over quota). Refuses if
 * the bill is still pending — those settle through {@link settleSessionLog} —
 * and is safe to re-run: an existing row for the log short-circuits it.
 */
export async function backfillLedgerRow(log: SessionLog): Promise<boolean> {
  if (log.pending) throw new Error('That bill is still pending — settle it instead');
  if (!log.payment) throw new Error('That bill has no payment method recorded');
  // Nothing to book for a comped session; writing ₹0 income is just noise.
  if (log.bill <= 0) return false;

  const existing = await getDocs(
    query(collection(db, 'accounts'), where('sessionLogId', '==', log.id)),
  );
  if (!existing.empty) return false;

  const splitFields =
    log.payment === 'mixed' && log.cashAmount != null && log.onlineAmount != null
      ? { cashAmount: round2(log.cashAmount), onlineAmount: round2(log.onlineAmount) }
      : {};

  await setDoc(doc(collection(db, 'accounts')), {
    type: 'income' as const,
    source: 'session' as const,
    category: (log.legs?.length ?? 0) > 1 ? 'multiple' : log.stationType,
    amount: log.bill,
    payment: log.payment,
    ...splitFields,
    remark: log.remark,
    sessionLogId: log.id,
    businessDate: log.businessDate,
    businessMonth: log.businessMonth,
    createdAt: serverTimestamp(),
  });
  return true;
}

export interface SessionLogBillingPatch {
  bill: number;
  payment: PaymentMethod;
  /** Cash / online split; persisted only when `payment === 'mixed'`. */
  cashAmount?: number | undefined;
  onlineAmount?: number | undefined;
}

/**
 * Corrects the final bill and/or payment method on a `sessionLog/{id}` row
 * and mirrors both onto the linked `accounts` row (matched by `sessionLogId`)
 * in one batch, so the ledger never disagrees with the log. Admin-only by
 * rules.
 */
export async function updateSessionLogBilling(
  sessionLogId: string,
  { bill, payment, cashAmount, onlineAmount }: SessionLogBillingPatch,
): Promise<void> {
  if (!Number.isFinite(bill) || bill < 0) {
    throw new Error('Amount must be a non-negative number');
  }
  if (payment === 'mixed') {
    if (cashAmount == null || onlineAmount == null || cashAmount < 0 || onlineAmount < 0) {
      throw new Error('Mixed payments need the cash / online split');
    }
    if (round2(cashAmount + onlineAmount) !== round2(bill)) {
      throw new Error('Cash + online must add up to the bill');
    }
  }
  const split =
    payment === 'mixed' && cashAmount != null && onlineAmount != null
      ? { cashAmount: round2(cashAmount), onlineAmount: round2(onlineAmount) }
      : { cashAmount: deleteField(), onlineAmount: deleteField() };

  const logSnap = await getDoc(doc(db, 'sessionLog', sessionLogId));
  if (logSnap.data()?.pending) {
    await updateDoc(doc(db, 'sessionLog', sessionLogId), { bill });
    return;
  }
  const accountsSnap = await getDocs(
    query(collection(db, 'accounts'), where('sessionLogId', '==', sessionLogId)),
  );
  const movementsSnap = await getDocs(
    query(collection(db, 'stockMovements'), where('sessionLogId', '==', sessionLogId)),
  );
  const batch = writeBatch(db);
  movementsSnap.forEach((d) =>
    batch.update(
      d.ref,
      movementPayment({ bill, payment, cashAmount, onlineAmount }, Number(d.data().amount ?? 0)),
    ),
  );
  batch.update(doc(db, 'sessionLog', sessionLogId), { bill, payment, ...split });
  accountsSnap.forEach((d) => {
    batch.update(doc(db, 'accounts', d.id), { amount: bill, payment, ...split });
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

export async function updateAccountBilling(
  account: { id: string; sessionLogId?: string | undefined },
  patch: SessionLogBillingPatch,
): Promise<void> {
  if (account.sessionLogId) return updateSessionLogBilling(account.sessionLogId, patch);
  if (!Number.isFinite(patch.bill) || patch.bill < 0) throw new Error('Invalid amount');
  if (
    patch.payment === 'mixed' &&
    (patch.cashAmount == null ||
      patch.onlineAmount == null ||
      patch.cashAmount < 0 ||
      patch.onlineAmount < 0 ||
      round2(patch.cashAmount + patch.onlineAmount) !== round2(patch.bill))
  )
    throw new Error('Invalid payment split');
  const batch = writeBatch(db);
  const payment = patch.payment === 'card' ? 'online' : patch.payment;
  const split =
    payment === 'mixed'
      ? { cashAmount: patch.cashAmount, onlineAmount: patch.onlineAmount }
      : { cashAmount: deleteField(), onlineAmount: deleteField() };
  const movements = await getDocs(
    query(collection(db, 'stockMovements'), where('accountId', '==', account.id)),
  );
  const accountSnap = await getDoc(doc(db, 'accounts', account.id));
  const amountChanged = accountSnap.data()?.amount !== patch.bill;
  const previousTotal = movements.docs.reduce((sum, d) => sum + Number(d.data().amount ?? 0), 0);
  let allocated = 0;
  movements.docs.forEach((d, index) => {
    const previous = Number(d.data().amount ?? 0);
    const amount = amountChanged
      ? index === movements.size - 1
        ? round2(patch.bill - allocated)
        : Math.min(
            round2(patch.bill - allocated),
            round2(
              patch.bill * (previousTotal > 0 ? previous / previousTotal : 1 / movements.size),
            ),
          )
      : previous;
    allocated = round2(allocated + amount);
    batch.update(d.ref, {
      ...(amountChanged ? { amount } : {}),
      ...movementPayment(patch, amount),
    });
  });
  batch.update(doc(db, 'accounts', account.id), { amount: patch.bill, payment, ...split });
  await batch.commit();
}

export async function addExtraPerson(stationId: string, nowMs = Date.now()): Promise<void> {
  const ref = doc(db, 'sessions', stationId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const data = sessionSchema.parse({ ...snap.data(), stationId });
    if (data.status !== 'active') throw new Error('Resume the session before adding a person.');
    const extrasItems = [
      ...pricedExtras(data, nowMs),
      {
        id: crypto.randomUUID(),
        name: 'Extra person',
        amount: 50,
        personStartSec: sessionElapsedSec(data, nowMs),
      },
    ];
    tx.update(ref, {
      extrasItems,
      extras: round2(data.extras + sumExtras(extrasItems) - sumExtras(data.extrasItems)),
    });
  });
}

function movementPayment(patch: SessionLogBillingPatch, amount: number) {
  const cash = patch.bill > 0 ? round2((amount * (patch.cashAmount ?? 0)) / patch.bill) : 0;
  return {
    payment: patch.payment === 'card' ? 'online' : patch.payment,
    cashAmount: patch.payment === 'mixed' ? cash : deleteField(),
    onlineAmount: patch.payment === 'mixed' ? round2(amount - cash) : deleteField(),
  };
}
