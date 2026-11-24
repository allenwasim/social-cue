import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { round2, sumExtras } from './billing';
import { businessDate, businessMonth } from './businessDay';
import type {
  ExtrasItem,
  PaymentMethod,
  Session,
  SessionLog,
  StockItem,
  StockMovement,
} from './schemas';

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export interface NewStockType {
  name: string;
  price: number;
  cost?: number;
  quantity?: number;
  image?: string;
  unit?: string;
  order?: number;
}

/** Staff: define a new snack type (name, sale price, optional cost & image). */
export async function addStockType(input: NewStockType): Promise<void> {
  await addDoc(collection(db, 'stockItems'), {
    name: input.name.trim(),
    price: input.price,
    ...(input.cost != null ? { cost: input.cost } : {}),
    quantity: input.quantity ?? 0,
    ...(input.image ? { image: input.image } : {}),
    ...(input.unit?.trim() ? { unit: input.unit.trim() } : {}),
    order: input.order ?? Date.now(),
    soldCount: 0,
    archived: false,
    createdAt: serverTimestamp(),
  });
}

/** Staff: edit a snack type's name / price / cost / image. */
export async function updateStockType(
  id: string,
  patch: Partial<Pick<StockItem, 'name' | 'price' | 'cost' | 'image' | 'unit' | 'archived'>>,
): Promise<void> {
  await updateDoc(doc(db, 'stockItems', id), patch);
}

/** Admin: delete a snack type outright (only when it was never sold). */
export async function deleteStockType(id: string): Promise<void> {
  await deleteDoc(doc(db, 'stockItems', id));
}

/**
 * Admin: remove a stock-ledger entry AND reverse everything it did — a
 * deleted sale returns its units to the shelf, walks back the sold tally,
 * and subtracts the earning from the linked bill and accounts row; a deleted
 * restock/adjust takes its units back off the shelf. Old counter-sale rows
 * written before ledger linking can't reach their accounts row — the result
 * says so, and the ledger must be corrected from the Accounts page.
 */
export async function deleteStockMovement(movement: StockMovement): Promise<UpdateMovementResult> {
  const movementRef = doc(db, 'stockMovements', movement.id);
  const stockRef = doc(db, 'stockItems', movement.stockItemId);
  const logRef = movement.sessionLogId ? doc(db, 'sessionLog', movement.sessionLogId) : null;
  const sessionAccountIds = movement.sessionLogId
    ? (
        await getDocs(
          query(collection(db, 'accounts'), where('sessionLogId', '==', movement.sessionLogId)),
        )
      ).docs.map((d) => d.id)
    : [];

  let ledgerUpdated = true;
  await runTransaction(db, async (tx) => {
    const moveSnap = await tx.get(movementRef);
    const current = moveSnap.data() as StockMovement | undefined;
    if (!current) return; // already gone — nothing to reverse
    const stockSnap = await tx.get(stockRef);
    const stock = stockSnap.exists() ? (stockSnap.data() as StockItem) : null;
    const logSnap = logRef ? await tx.get(logRef) : null;

    // --- Shelf ripple: undo the movement's effect on the on-hand count. ---
    const effect =
      current.type === 'sale'
        ? -current.qty
        : current.type === 'restock'
          ? current.qty
          : (current.delta ?? current.qty);
    if (stock && effect !== 0) {
      const newQuantity = stock.quantity - effect;
      if (newQuantity < 0) {
        throw new Error(
          `Reversing this entry would take ${stock.name} below zero on the shelf (${stock.quantity} on hand). Fix the shelf count first.`,
        );
      }
      tx.update(stockRef, { quantity: newQuantity });
    }
    if (stock && current.type === 'sale') {
      tx.update(stockRef, { soldCount: Math.max(0, stock.soldCount - current.qty) });
    }

    // --- Money ripple: take the earning back out of the bill and ledger. ---
    const amount = current.type === 'sale' ? (current.amount ?? 0) : 0;
    if (amount !== 0) {
      if (logSnap?.exists() && logRef) {
        const log = logSnap.data() as {
          bill: number;
          extras: number;
          extrasItems: ExtrasItem[];
        };
        const matches = log.extrasItems.filter(
          (i) =>
            i.stockItemId === current.stockItemId &&
            (i.qty ?? 1) === current.qty &&
            i.amount === current.amount,
        );
        const extrasItems =
          matches.length === 1
            ? log.extrasItems.filter((i) => i.id !== matches[0]!.id)
            : log.extrasItems;
        tx.update(logRef, {
          bill: round2(Math.max(0, log.bill - amount)),
          extras: round2(Math.max(0, log.extras - amount)),
          extrasItems,
        });
        for (const accountId of sessionAccountIds) {
          tx.update(doc(db, 'accounts', accountId), { amount: increment(-amount) });
        }
      } else if (current.accountId) {
        tx.update(doc(db, 'accounts', current.accountId), { amount: increment(-amount) });
      } else {
        ledgerUpdated = false;
      }
    }

    tx.delete(movementRef);
  });
  return { ledgerUpdated };
}

/**
 * Records a sale movement for a snack that a bill charged for but the stock
 * ledger never captured. On-hand count is deliberately untouched: the unit
 * left the shelf when it was added to the session — only the ledger entry
 * (and its popularity tally) is missing.
 */
export async function backfillSnackSale(input: {
  stockItemId: string;
  name: string;
  qty: number;
  unitPrice?: number | undefined;
  amount: number;
  sessionLogId: string;
  businessDate: string;
  businessMonth: string;
}): Promise<void> {
  await addDoc(collection(db, 'stockMovements'), {
    stockItemId: input.stockItemId,
    name: input.name,
    type: 'sale' as const,
    qty: input.qty,
    ...(input.unitPrice != null ? { unitPrice: input.unitPrice } : {}),
    amount: round2(input.amount),
    source: 'session' as const,
    sessionLogId: input.sessionLogId,
    businessDate: input.businessDate,
    businessMonth: input.businessMonth,
    createdAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'stockItems', input.stockItemId), {
    soldCount: increment(input.qty),
  }).catch(() => {
    // The snack type may have been deleted since — the ledger row still stands.
  });
}

export interface UpdateMovementResult {
  /** False when the money change couldn't reach the ledger (unlinked old row). */
  ledgerUpdated: boolean;
}

/**
 * Admin: correct a stock-ledger entry — and ripple the correction everywhere
 * it is felt. Quantity changes adjust the on-hand count (and sold tally for
 * sales); amount changes flow into the linked accounts row and, for
 * session-sourced sales, the session log's bill and extras. Old counter-sale
 * rows written before ledger linking can't reach their accounts row — the
 * result says so, and the ledger must be corrected from the Accounts page.
 */
export async function updateStockMovement(
  movement: StockMovement,
  patch: { qty: number; amount?: number },
): Promise<UpdateMovementResult> {
  if (!Number.isInteger(patch.qty) || patch.qty <= 0) {
    throw new Error('Quantity must be a whole number above zero');
  }
  if (patch.amount != null && (!Number.isFinite(patch.amount) || patch.amount < 0)) {
    throw new Error('Amount must be a non-negative number');
  }

  const movementRef = doc(db, 'stockMovements', movement.id);
  const stockRef = doc(db, 'stockItems', movement.stockItemId);
  const logRef = movement.sessionLogId ? doc(db, 'sessionLog', movement.sessionLogId) : null;
  // A session's accounts row is linked by id; queries aren't allowed inside
  // transactions, so resolve it up front.
  const sessionAccountIds = movement.sessionLogId
    ? (
        await getDocs(
          query(collection(db, 'accounts'), where('sessionLogId', '==', movement.sessionLogId)),
        )
      ).docs.map((d) => d.id)
    : [];

  let ledgerUpdated = true;
  await runTransaction(db, async (tx) => {
    const moveSnap = await tx.get(movementRef);
    const current = moveSnap.data() as StockMovement | undefined;
    if (!current) throw new Error('That history entry no longer exists');
    const stockSnap = await tx.get(stockRef);
    const stock = stockSnap.exists() ? (stockSnap.data() as StockItem) : null;
    const logSnap = logRef ? await tx.get(logRef) : null;

    const qtyDelta = patch.qty - current.qty;
    const newAmount = patch.amount != null ? round2(patch.amount) : undefined;
    // Only a sale's amount is money on a bill; a loss's amount is its cost value.
    const amountDelta =
      current.type === 'sale' && newAmount != null && current.amount != null
        ? round2(newAmount - current.amount)
        : 0;

    // --- Shelf ripple: the record now says more/less stock actually moved. ---
    let shelfDelta = 0;
    let newDelta: number | undefined;
    if (current.type === 'sale') shelfDelta = -qtyDelta;
    else if (current.type === 'restock') shelfDelta = qtyDelta;
    else {
      // Adjustments and losses carry their signed shelf effect in `delta`.
      const oldEffect = current.delta ?? current.qty;
      newDelta = oldEffect < 0 ? -patch.qty : patch.qty;
      shelfDelta = newDelta - oldEffect;
    }
    if (stock && shelfDelta !== 0) {
      const newQuantity = stock.quantity + shelfDelta;
      if (newQuantity < 0) {
        throw new Error(
          `That correction would take ${stock.name} below zero on the shelf (${stock.quantity} on hand). Fix the shelf count first.`,
        );
      }
      tx.update(stockRef, { quantity: newQuantity });
    }
    if (stock && current.type === 'sale' && qtyDelta !== 0) {
      tx.update(stockRef, { soldCount: Math.max(0, stock.soldCount + qtyDelta) });
    }

    // --- Money ripple: the bill and ledger follow the corrected amount. ---
    if (amountDelta !== 0) {
      if (logSnap?.exists() && logRef) {
        const log = logSnap.data() as {
          bill: number;
          extras: number;
          extrasItems: ExtrasItem[];
        };
        // Best-effort: also fix the matching line inside the logged bill so
        // its item list agrees with its totals.
        const matches = log.extrasItems.filter(
          (i) =>
            i.stockItemId === current.stockItemId &&
            (i.qty ?? 1) === current.qty &&
            i.amount === current.amount,
        );
        const extrasItems =
          matches.length === 1
            ? log.extrasItems.map((i) =>
                i.id === matches[0]!.id ? { ...i, qty: patch.qty, amount: newAmount! } : i,
              )
            : log.extrasItems;
        tx.update(logRef, {
          bill: round2(log.bill + amountDelta),
          extras: round2(log.extras + amountDelta),
          extrasItems,
        });
        for (const accountId of sessionAccountIds) {
          tx.update(doc(db, 'accounts', accountId), { amount: increment(amountDelta) });
        }
      } else if (current.accountId) {
        tx.update(doc(db, 'accounts', current.accountId), { amount: increment(amountDelta) });
      } else {
        ledgerUpdated = false;
      }
    }

    tx.update(movementRef, {
      qty: patch.qty,
      ...(newAmount != null ? { amount: newAmount } : {}),
      ...(newDelta != null ? { delta: newDelta } : {}),
    });
  });
  return { ledgerUpdated };
}

/**
 * Staff: correct a snack's on-hand count to what the shelf actually holds.
 * The change is banked as an `adjust` movement (signed via `delta`) so the
 * ledger explains why the count moved without a matching sale/restock.
 */
export async function adjustStockQuantity(id: string, newQuantity: number): Promise<void> {
  if (!Number.isInteger(newQuantity) || newQuantity < 0) {
    throw new Error('On-hand count must be a whole number');
  }
  const ref = doc(db, 'stockItems', id);
  const now = new Date();
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() as StockItem | undefined;
    if (!data) throw new Error('That snack no longer exists');
    const delta = newQuantity - data.quantity;
    if (delta === 0) return;
    tx.update(ref, { quantity: newQuantity });
    tx.set(doc(collection(db, 'stockMovements')), {
      stockItemId: id,
      name: data.name,
      type: 'adjust' as const,
      qty: Math.abs(delta),
      delta,
      source: 'manual' as const,
      businessDate: businessDate(now),
      businessMonth: businessMonth(now),
      createdAt: serverTimestamp(),
    });
  });
}

/** Staff: add units to inventory and bank a restock movement. */
export async function restockItem(id: string, qty: number): Promise<void> {
  if (!Number.isInteger(qty) || qty <= 0)
    throw new Error('Restock quantity must be a whole number');
  const ref = doc(db, 'stockItems', id);
  const now = new Date();
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() as StockItem | undefined;
    if (!data) throw new Error('That snack no longer exists');
    tx.update(ref, { quantity: data.quantity + qty });
    tx.set(doc(collection(db, 'stockMovements')), {
      stockItemId: id,
      name: data.name,
      type: 'restock' as const,
      ...(data.cost != null ? { unitCost: data.cost } : {}),
      qty,
      source: 'manual' as const,
      businessDate: businessDate(now),
      businessMonth: businessMonth(now),
      createdAt: serverTimestamp(),
    });
  });
}

/**
 * Staff: restock several snacks in one go. Each line adds to its on-hand count
 * and banks its own restock movement, all in a single transaction.
 */
export async function restockMany(lines: { item: StockItem; qty: number }[]): Promise<void> {
  const basket = lines.filter((l) => Number.isInteger(l.qty) && l.qty > 0);
  if (basket.length === 0) throw new Error('Enter a quantity for at least one snack');
  const now = new Date();
  const businessDay = businessDate(now);
  const businessMo = businessMonth(now);

  await runTransaction(db, async (tx) => {
    const snaps = await Promise.all(basket.map((l) => tx.get(doc(db, 'stockItems', l.item.id))));
    basket.forEach((line, i) => {
      const data = snaps[i]?.data() as StockItem | undefined;
      if (!data) throw new Error(`${line.item.name} no longer exists`);
      tx.update(doc(db, 'stockItems', line.item.id), { quantity: data.quantity + line.qty });
      tx.set(doc(collection(db, 'stockMovements')), {
        stockItemId: line.item.id,
        name: data.name,
        type: 'restock' as const,
        ...(data.cost != null ? { unitCost: data.cost } : {}),
        qty: line.qty,
        source: 'manual' as const,
        businessDate: businessDay,
        businessMonth: businessMo,
        createdAt: serverTimestamp(),
      });
    });
  });
}

/**
 * Staff: book snacks that left the shelf without reaching a bill (taken and
 * forgotten). Each line comes off the on-hand count and banks a `loss`
 * movement valued at the snack's purchase value, all in one transaction. A
 * snack with no purchase value is still counted, with no amount.
 */
export async function recordStockLoss(
  lines: { item: StockItem; qty: number }[],
  note: string,
): Promise<void> {
  const basket = lines.filter((l) => Number.isInteger(l.qty) && l.qty > 0);
  if (basket.length === 0) throw new Error('Enter a quantity for at least one snack');
  const now = new Date();
  const businessDay = businessDate(now);
  const businessMo = businessMonth(now);
  const reason = note.trim();

  await runTransaction(db, async (tx) => {
    const snaps = await Promise.all(basket.map((l) => tx.get(doc(db, 'stockItems', l.item.id))));
    basket.forEach((line, i) => {
      const data = snaps[i]?.data() as StockItem | undefined;
      if (!data) throw new Error(`${line.item.name} no longer exists`);
      if (data.quantity < line.qty) {
        throw new Error(
          `Only ${data.quantity} × ${data.name} on the shelf count. Correct the count instead.`,
        );
      }
    });
    basket.forEach((line, i) => {
      const data = snaps[i]!.data() as StockItem;
      tx.update(doc(db, 'stockItems', line.item.id), { quantity: data.quantity - line.qty });
      tx.set(doc(collection(db, 'stockMovements')), {
        stockItemId: line.item.id,
        name: data.name,
        type: 'loss' as const,
        qty: line.qty,
        delta: -line.qty,
        unitPrice: data.price,
        ...(data.cost != null ? { unitCost: data.cost, amount: round2(data.cost * line.qty) } : {}),
        ...(reason ? { note: reason } : {}),
        source: 'manual' as const,
        businessDate: businessDay,
        businessMonth: businessMo,
        createdAt: serverTimestamp(),
      });
    });
  });
}

export interface SaleLine {
  item: StockItem;
  qty: number;
}

export interface SellStockInput {
  lines: SaleLine[];
  payment: PaymentMethod;
  cashAmount?: number;
  onlineAmount?: number;
}

/**
 * Staff: sell snacks at the counter (no session). Decrements every line's
 * stock, banks a `sale` movement per line, and writes ONE income row to
 * `accounts` for the whole basket so the ledger and cash drawer agree.
 */
export async function sellStockStandalone({
  lines,
  payment,
  cashAmount,
  onlineAmount,
}: SellStockInput): Promise<void> {
  const basket = lines.filter((l) => l.qty > 0);
  if (basket.length === 0) throw new Error('Add at least one item to sell');
  let total = round2(basket.reduce((acc, l) => acc + l.item.price * l.qty, 0));
  const now = new Date();
  const businessDay = businessDate(now);
  const businessMo = businessMonth(now);
  const splitFields =
    payment === 'mixed' && cashAmount != null && onlineAmount != null
      ? { cashAmount: round2(cashAmount), onlineAmount: round2(onlineAmount) }
      : {};

  // Movements carry their basket's accounts row id so a later history
  // correction can ripple into the ledger.
  const accountRef = doc(collection(db, 'accounts'));

  await runTransaction(db, async (tx) => {
    // Read every line first (Firestore requires all reads before writes).
    const snaps = await Promise.all(basket.map((l) => tx.get(doc(db, 'stockItems', l.item.id))));
    basket.forEach((line, i) => {
      const data = snaps[i]?.data() as StockItem | undefined;
      if (!data) throw new Error(`${line.item.name} no longer exists`);
      if (data.quantity < line.qty) {
        throw new Error(`Only ${data.quantity} × ${data.name} left in stock`);
      }
    });

    total = round2(
      basket.reduce((sum, line, i) => sum + (snaps[i]!.data() as StockItem).price * line.qty, 0),
    );
    if (
      payment === 'mixed' &&
      (cashAmount == null ||
        onlineAmount == null ||
        cashAmount < 0 ||
        onlineAmount < 0 ||
        round2(cashAmount + onlineAmount) !== total)
    )
      throw new Error('Prices changed or payment split is invalid. Refresh and check the total.');
    basket.forEach((line, i) => {
      const data = snaps[i]!.data() as StockItem;
      const ref = doc(db, 'stockItems', line.item.id);
      tx.update(ref, { quantity: data.quantity - line.qty, soldCount: increment(line.qty) });
      tx.set(doc(collection(db, 'stockMovements')), {
        stockItemId: line.item.id,
        name: data.name,
        type: 'sale' as const,
        qty: line.qty,
        unitPrice: data.price,
        ...(data.cost != null ? { unitCost: data.cost } : {}),
        amount: round2(data.price * line.qty),
        payment,
        ...(payment === 'mixed'
          ? {
              cashAmount: round2(((data.price * line.qty) / total) * (cashAmount ?? 0)),
              onlineAmount: round2(
                data.price * line.qty -
                  round2(((data.price * line.qty) / total) * (cashAmount ?? 0)),
              ),
            }
          : {}),
        source: 'standalone' as const,
        accountId: accountRef.id,
        businessDate: businessDay,
        businessMonth: businessMo,
        createdAt: serverTimestamp(),
      });
    });

    tx.set(accountRef, {
      type: 'income' as const,
      source: 'stock' as const,
      category: 'stock',
      amount: total,
      payment,
      ...splitFields,
      remark: basket.map((l) => `${l.item.name} × ${l.qty}`).join(', '),
      businessDate: businessDay,
      businessMonth: businessMo,
      createdAt: serverTimestamp(),
    });
  });
}

/**
 * Staff: add a snack to a pay-later bill after its tables were freed. The
 * unit leaves the shelf now, the sale movement is written immediately
 * (linked to the log entry), and the pending bill grows by the snack's
 * price — settling later books the whole amount in one go.
 */
export async function addStockExtraToLog(log: SessionLog, item: StockItem): Promise<void> {
  const logRef = doc(db, 'sessionLog', log.id);
  const itemRef = doc(db, 'stockItems', item.id);
  await runTransaction(db, async (tx) => {
    const logSnap = await tx.get(logRef);
    const data = logSnap.data() as Omit<SessionLog, 'id'> | undefined;
    if (!data) throw new Error('That bill no longer exists');
    if (!data.pending) {
      throw new Error('This bill is already settled — snacks can no longer be added');
    }
    const itemSnap = await tx.get(itemRef);
    const stock = itemSnap.data() as StockItem | undefined;
    if (!stock) throw new Error('That snack no longer exists');
    if (stock.quantity < 1) throw new Error(`${stock.name} is out of stock`);

    const extra: ExtrasItem = {
      id: newId(),
      name: stock.name,
      amount: round2(stock.price),
      stockItemId: item.id,
      qty: 1,
      unitPrice: stock.price,
      ...(stock.cost != null ? { unitCost: stock.cost } : {}),
    };
    const extrasItems = [...data.extrasItems, extra];
    tx.update(itemRef, { quantity: stock.quantity - 1, soldCount: increment(1) });
    tx.update(logRef, {
      extrasItems,
      extras: sumExtras(extrasItems),
      bill: round2(data.bill + extra.amount),
    });
    tx.set(doc(collection(db, 'stockMovements')), {
      stockItemId: item.id,
      name: stock.name,
      type: 'sale' as const,
      qty: 1,
      unitPrice: stock.price,
      ...(stock.cost != null ? { unitCost: stock.cost } : {}),
      amount: extra.amount,
      source: 'session' as const,
      sessionLogId: log.id,
      businessDate: data.businessDate,
      businessMonth: data.businessMonth,
      createdAt: serverTimestamp(),
    });
  });
}

/**
 * Adds a snack to a live session as an extra, reserving it from stock right
 * away (strict counts) so two tables can't claim the last bottle. The sale
 * movement is written at checkout; {@link removeExtra} returns the reservation.
 */
export async function addStockExtra(stationId: string, item: StockItem, qty = 1): Promise<void> {
  if (!Number.isInteger(qty) || qty <= 0) throw new Error('Quantity must be a whole number');
  const sessionRef = doc(db, 'sessions', stationId);
  const itemRef = doc(db, 'stockItems', item.id);
  await runTransaction(db, async (tx) => {
    const sessionSnap = await tx.get(sessionRef);
    const session = sessionSnap.data() as Session | undefined;
    if (!session) throw new Error('Session no longer exists');
    const itemSnap = await tx.get(itemRef);
    const stock = itemSnap.data() as StockItem | undefined;
    if (!stock) throw new Error('That snack no longer exists');
    if (stock.quantity < qty) throw new Error(`Only ${stock.quantity} × ${stock.name} left`);

    const extra: ExtrasItem = {
      id: newId(),
      name: stock.name,
      amount: round2(stock.price * qty),
      stockItemId: item.id,
      qty,
      unitPrice: stock.price,
      ...(stock.cost != null ? { unitCost: stock.cost } : {}),
    };
    const items = [...session.extrasItems, extra];
    const extras = sumExtras(items);
    tx.update(itemRef, { quantity: stock.quantity - qty });
    tx.update(sessionRef, {
      extrasItems: items,
      extras,
      // A stopped table's bill is frozen — keep it honest when snacks change.
      ...(session.status === 'stopped' ? { bill: round2(session.sessionBill + extras) } : {}),
    });
  });
}
