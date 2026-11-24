import { z } from 'zod';
import { Timestamp } from 'firebase/firestore';

const timestamp = z.custom<Timestamp>((v) => v instanceof Timestamp, {
  message: 'Expected a Firestore Timestamp',
});

export const stationTypeSchema = z.enum(['ps4', 'board', 'pool']);
export type StationType = z.infer<typeof stationTypeSchema>;

export const paymentMethodSchema = z.enum(['cash', 'card', 'online', 'mixed']);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

export const tableModeSchema = z.enum(['split', 'full']);
export type TableMode = z.infer<typeof tableModeSchema>;

export const sessionStatusSchema = z.enum(['active', 'stopped']);
export type SessionStatus = z.infer<typeof sessionStatusSchema>;

export const extrasItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  amount: z.number().nonnegative(),
  /** Set when the extra is a snack drawn from stock (vs. an ad-hoc charge). */
  personStartSec: z.number().nonnegative().optional(),
  stockItemId: z.string().min(1).optional(),
  qty: z.number().int().positive().optional(),
  unitPrice: z.number().nonnegative().optional(),
  unitCost: z.number().nonnegative().optional(),
});
export type ExtrasItem = z.infer<typeof extrasItemSchema>;

/**
 * A completed leg of a multi-table session — the guest either moved tables
 * mid-session or ran extra tables at the same time ("add table").
 */
export const sessionLegSchema = z.object({
  stationId: z.string().min(1),
  stationType: stationTypeSchema,
  durationSec: z.number().nonnegative(),
  amount: z.number().nonnegative(),
  /** Wall-clock bounds of the leg (epoch ms); present for concurrent tables. */
  startMs: z.number().optional(),
  endMs: z.number().optional(),
  /** True when this leg's charge was the 60% minimum, not pro-rated time. */
  minApplied: z.boolean().optional(),
});
export type SessionLeg = z.infer<typeof sessionLegSchema>;

export const sessionSchema = z.object({
  stationId: z.string().min(1),
  stationType: stationTypeSchema,
  guestId: z.string().min(1),
  guestName: z.string().min(1),
  guestPhone: z.string().optional(),
  startTime: timestamp,
  status: sessionStatusSchema,
  rateSnapshot: z.number().positive(),
  totalSec: z.number().nonnegative().default(0),
  sessionBill: z.number().nonnegative().default(0),
  extras: z.number().nonnegative().default(0),
  extrasItems: z.array(extrasItemSchema).default([]),
  bill: z.number().nonnegative().default(0),
  minApplied: z.boolean().default(false),
  payment: paymentMethodSchema.optional(),
  /** Seconds the session spent paused (Stop & bill → Continue); not billed. */
  pausedSec: z.number().nonnegative().default(0),
  /** When the current pause began; absent while the timer is running. */
  stoppedAt: timestamp.optional(),
  /** Charges banked from tables this guest used earlier in the same session. */
  priorLegs: z.array(sessionLegSchema).default([]),
  /** Set when this table is part of a multi-table party (one combined bill). */
  groupId: z.string().min(1).optional(),
  /** True on the party's first table — the only one the minimum applies to. */
  groupPrimary: z.boolean().optional(),
  /** The unpaid session-log entry this session picked up when it was continued. */
  carriedLogId: z.string().min(1).optional(),
});
export type Session = z.infer<typeof sessionSchema>;

export const guestSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  phone: z.string().min(1),
  email: z.string().email().optional(),
  createdAt: timestamp,
});
export type Guest = z.infer<typeof guestSchema>;

export const sessionLogSchema = z.object({
  id: z.string().min(1),
  stationId: z.string().min(1),
  stationType: stationTypeSchema,
  guestId: z.string().min(1),
  guestName: z.string().min(1),
  guestPhone: z.string().optional(),
  startTime: timestamp,
  endTime: timestamp,
  durationSec: z.number().nonnegative(),
  rateSnapshot: z.number().positive(),
  sessionBill: z.number().nonnegative(),
  extras: z.number().nonnegative(),
  extrasItems: z.array(extrasItemSchema),
  bill: z.number().nonnegative(),
  minApplied: z.boolean(),
  /** Absent while the bill is pending (pay later); set when settled. */
  payment: paymentMethodSchema.optional(),
  /** Cash / online split, present only when `payment === 'mixed'`. */
  cashAmount: z.number().nonnegative().optional(),
  onlineAmount: z.number().nonnegative().optional(),
  /** True for a pay-later checkout that hasn't been settled yet. */
  pending: z.boolean().optional(),
  remark: z.string().default(''),
  businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  businessMonth: z.string().regex(/^\d{4}-\d{2}$/),
  tableMode: tableModeSchema.optional(),
  /** Per-table breakdown when the guest moved between stations. */
  legs: z.array(sessionLegSchema).optional(),
});
export type SessionLog = z.infer<typeof sessionLogSchema>;

export const accountTypeSchema = z.enum(['income', 'expense']);
export type AccountType = z.infer<typeof accountTypeSchema>;

export const accountSourceSchema = z.enum(['session', 'manual', 'stock']);
export type AccountSource = z.infer<typeof accountSourceSchema>;

export const accountSchema = z.object({
  id: z.string().min(1),
  type: accountTypeSchema,
  source: accountSourceSchema,
  category: z.string().min(1),
  // Zero is legitimate — a comped session still books an entry, and rejecting
  // it here made those rows invisible everywhere instead of merely worthless.
  amount: z.number().nonnegative(),
  payment: paymentMethodSchema.optional(),
  /** Cash / online split, present only when `payment === 'mixed'`. */
  cashAmount: z.number().nonnegative().optional(),
  onlineAmount: z.number().nonnegative().optional(),
  description: z.string().optional(),
  remark: z.string().default(''),
  sessionLogId: z.string().optional(),
  businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  businessMonth: z.string().regex(/^\d{4}-\d{2}$/),
  createdAt: timestamp,
});
export type Account = z.infer<typeof accountSchema>;

export const pricingSchema = z.object({
  ps4: z.number().positive(),
  board: z.number().positive(),
  pool: z.number().positive(),
  /**
   * Hourly rate for the full (un-split) Board 1. Independent of the half rate —
   * set it to whatever the full table should cost. Older pricing docs omit it,
   * in which case billing falls back to 2× the board rate.
   */
  boardFull: z.number().positive().optional(),
});
export type Pricing = z.infer<typeof pricingSchema>;

export const tableModesSchema = z.object({
  large: tableModeSchema,
});
export type TableModes = z.infer<typeof tableModesSchema>;

export const whitelistSchema = z.object({
  emails: z.array(z.string().email()),
});
export type Whitelist = z.infer<typeof whitelistSchema>;

export const userRoleSchema = z.enum(['staff', 'admin', 'shareholder']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const userSchema = z.object({
  uid: z.string().min(1),
  email: z.string().email(),
  displayName: z.string().optional(),
  photoURL: z.string().url().optional(),
  role: userRoleSchema,
  createdAt: timestamp,
});
export type User = z.infer<typeof userSchema>;

export const publicStationStatusSchema = z.enum(['available', 'occupied', 'billing']);
export type PublicStationStatus = z.infer<typeof publicStationStatusSchema>;

export const floorStatusSchema = z.object({
  updatedAt: timestamp,
  tableMode: tableModeSchema,
  // Older docs predate the shop toggle — treat a missing flag as open.
  shopOpen: z.boolean().default(true),
  stations: z.array(
    z.object({
      id: z.string().min(1),
      status: publicStationStatusSchema,
      /** Epoch ms the current occupant started at this table (occupied only). */
      sinceMs: z.number().optional(),
    }),
  ),
});
export type FloorStatus = z.infer<typeof floorStatusSchema>;

export const shopStatusSchema = z.object({
  open: z.boolean(),
});
export type ShopStatus = z.infer<typeof shopStatusSchema>;

/**
 * A board / card game the venue offers, shown publicly on the status page so
 * guests can read the rules. Images are stored inline as downscaled data URLs
 * (no Cloud Storage needed) so the doc stays self-contained.
 */
export const gameSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(''),
  images: z.array(z.string()).default([]),
  order: z.number().default(0),
  /** Games with a built-in scorer link to it from the status page. */
  calculator: z.enum(['flip7']).optional(),
  createdAt: timestamp,
});
export type Game = z.infer<typeof gameSchema>;

/**
 * A snack/drink the venue keeps in stock. Admins define the type (name, sale
 * price, optional image); staff restock and sell it. `quantity` is the live
 * on-hand count, kept strict so the floor can't oversell. Images are stored
 * inline as downscaled data URLs (same approach as {@link gameSchema}).
 */
export const stockItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  price: z.number().positive(),
  /** Purchase (cost) value per unit; profit = price − cost. */
  cost: z.number().nonnegative().optional(),
  quantity: z.number().int().nonnegative(),
  image: z.string().optional(),
  /** Free-text unit shown next to the count, e.g. "bottle", "500 ml". */
  unit: z.string().optional(),
  order: z.number().default(0),
  /** Running tally of units sold; drives "most sold first" ordering. */
  soldCount: z.number().nonnegative().default(0),
  archived: z.boolean().default(false),
  createdAt: timestamp,
});
export type StockItem = z.infer<typeof stockItemSchema>;

export const stockMovementTypeSchema = z.enum(['restock', 'sale', 'adjust', 'loss']);
export type StockMovementType = z.infer<typeof stockMovementTypeSchema>;

export const stockMovementSourceSchema = z.enum(['manual', 'standalone', 'session']);
export type StockMovementSource = z.infer<typeof stockMovementSourceSchema>;

/**
 * Immutable ledger of every stock change. `sale` rows (standalone + session)
 * are the single source for snack analytics; `restock`/`adjust` track on-hand
 * changes; `loss` rows are snacks that left the shelf without being billed,
 * valued at purchase cost in `amount`. Never updated — corrections are new
 * `adjust` rows.
 */
export const stockMovementSchema = z.object({
  id: z.string().min(1),
  stockItemId: z.string().min(1),
  name: z.string().min(1),
  type: stockMovementTypeSchema,
  qty: z.number().int().positive(),
  /** Signed on-hand change for `adjust` and `loss` rows (qty stays the magnitude). */
  delta: z.number().int().optional(),
  unitPrice: z.number().nonnegative().optional(),
  unitCost: z.number().nonnegative().optional(),
  amount: z.number().nonnegative().optional(),
  payment: paymentMethodSchema.optional(),
  cashAmount: z.number().nonnegative().optional(),
  onlineAmount: z.number().nonnegative().optional(),
  source: stockMovementSourceSchema,
  sessionLogId: z.string().optional(),
  /** The counter-sale basket's accounts row, so corrections reach the ledger. */
  accountId: z.string().optional(),
  /** Why the units went missing, for `loss` rows. */
  note: z.string().optional(),
  businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  businessMonth: z.string().regex(/^\d{4}-\d{2}$/),
  createdAt: timestamp,
});
export type StockMovement = z.infer<typeof stockMovementSchema>;
