import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  increment,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import { round2, sumExtras } from './billing';
import { businessDate, businessMonth } from './businessDay';
import type { ExtrasItem, PaymentMethod, Session, StockItem } from './schemas';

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
 * Admin: remove a single stock-ledger entry (a history row). This only deletes
 * the movement record — it does not adjust on-hand counts or any linked
 * accounts row, so use it to prune mistaken/duplicate history, not to reverse a
 * sale.
 */
export async function deleteStockMovement(id: string): Promise<void> {
  await deleteDoc(doc(db, 'stockMovements', id));
}

/**
 * Admin: correct a stock-ledger entry's quantity / amount. Same contract as
 * {@link deleteStockMovement}: it rewrites the history line only — on-hand
 * counts and the accounts ledger are untouched.
 */
export async function updateStockMovement(
  id: string,
  patch: { qty: number; amount?: number },
): Promise<void> {
  if (!Number.isInteger(patch.qty) || patch.qty <= 0) {
    throw new Error('Quantity must be a whole number above zero');
  }
  if (patch.amount != null && (!Number.isFinite(patch.amount) || patch.amount < 0)) {
    throw new Error('Amount must be a non-negative number');
  }
  await updateDoc(doc(db, 'stockMovements', id), {
    qty: patch.qty,
    ...(patch.amount != null ? { amount: round2(patch.amount) } : {}),
  });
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
        qty: line.qty,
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
  const total = round2(basket.reduce((acc, l) => acc + l.item.price * l.qty, 0));
  const now = new Date();
  const businessDay = businessDate(now);
  const businessMo = businessMonth(now);
  const splitFields =
    payment === 'mixed' && cashAmount != null && onlineAmount != null
      ? { cashAmount: round2(cashAmount), onlineAmount: round2(onlineAmount) }
      : {};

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
        amount: round2(data.price * line.qty),
        payment,
        ...splitFields,
        source: 'standalone' as const,
        businessDate: businessDay,
        businessMonth: businessMo,
        createdAt: serverTimestamp(),
      });
    });

    tx.set(doc(collection(db, 'accounts')), {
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
    };
    const items = [...session.extrasItems, extra];
    tx.update(itemRef, { quantity: stock.quantity - qty });
    tx.update(sessionRef, { extrasItems: items, extras: sumExtras(items) });
  });
}
