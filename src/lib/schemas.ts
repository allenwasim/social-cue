import { z } from 'zod';
import { Timestamp } from 'firebase/firestore';

const timestamp = z.custom<Timestamp>((v) => v instanceof Timestamp, {
  message: 'Expected a Firestore Timestamp',
});

export const stationTypeSchema = z.enum(['ps4', 'board', 'pool']);
export type StationType = z.infer<typeof stationTypeSchema>;

export const paymentMethodSchema = z.enum(['cash', 'card', 'online']);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

export const tableModeSchema = z.enum(['split', 'full']);
export type TableMode = z.infer<typeof tableModeSchema>;

export const sessionStatusSchema = z.enum(['active', 'stopped']);
export type SessionStatus = z.infer<typeof sessionStatusSchema>;

export const extrasItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  amount: z.number().nonnegative(),
});
export type ExtrasItem = z.infer<typeof extrasItemSchema>;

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
  payment: paymentMethodSchema,
  remark: z.string().default(''),
  businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  businessMonth: z.string().regex(/^\d{4}-\d{2}$/),
  tableMode: tableModeSchema.optional(),
});
export type SessionLog = z.infer<typeof sessionLogSchema>;

export const accountTypeSchema = z.enum(['income', 'expense']);
export type AccountType = z.infer<typeof accountTypeSchema>;

export const accountSourceSchema = z.enum(['session', 'manual']);
export type AccountSource = z.infer<typeof accountSourceSchema>;

export const accountSchema = z.object({
  id: z.string().min(1),
  type: accountTypeSchema,
  source: accountSourceSchema,
  category: z.string().min(1),
  amount: z.number().positive(),
  payment: paymentMethodSchema.optional(),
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

export const userRoleSchema = z.enum(['staff', 'admin']);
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
  stations: z.array(
    z.object({
      id: z.string().min(1),
      status: publicStationStatusSchema,
    }),
  ),
});
export type FloorStatus = z.infer<typeof floorStatusSchema>;
