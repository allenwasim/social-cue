# Data Model

Every collection's authoritative shape is the zod schema in [`src/lib/schemas.ts`](../src/lib/schemas.ts). This document explains the _lifecycle_ of each one.

## Collections

### `sessions/{stationId}`

Live state of a station. The doc ID **is** the station ID, so each station has at most one live session.

- **Created** when staff starts a session (`Start` button in the session modal), or when an unpaid `sessionLog` entry is continued on a table — that session carries the entry's tables as `priorLegs`, its snacks as plain extras, and its id as `carriedLogId`.
- **Updated** while running: `status` flips `active → stopped` when staff hits "Stop & Bill". `extrasItems` is appended to as drinks/snacks are added. `payment` and final `bill` are set on the checkout screen.
- **Deleted** at checkout, atomically with creating the corresponding `sessionLog` entry and `accounts` income entry.

Rate at start time is snapshotted onto the session doc — a mid-session pricing change does not retroactively re-bill an in-progress guest.

### `guests/{id}`

The customer roster.

- **Created** from the guest picker in the session modal, or from the Guests page.
- **Updated** never, except when admin edits a phone/email.
- **Deleted** by an admin from the Guests page.

### `sessionLog/{id}`

The permanent log of completed sessions. One row per checkout. `id` is a Firestore auto-id.

- **Created** at checkout, atomically with deleting the session and writing the income entry.
- **Never updated** except for the `remark` field (free-text note), and — while `pending` (pay later) — its settlement: payment, split, and the amount actually paid (`bill`).
- **Deleted** by admin (rare; for mistakes), or by staff when continuing an unpaid entry on a table: the entry is first tagged `continuedTo: <stationId>`, and rules allow the delete only in the same write that creates that station's session with a matching `carriedLogId`, so the bill always moves rather than vanishes.

Indexed on `(businessMonth ASC, startTime DESC)` so the log page can paginate by month without a client-side sort.

### `accounts/{id}`

The income/expense ledger. Auto-id.

- **Income, source = `'session'`**: written at checkout from `sessionLog`. Has a `sessionLogId` link.
- **Income/Expense, source = `'manual'`**: written from the Accounts page (admin only). Staff may write manual **expenses** from the Expenses page.
- **Read** in full by admins and shareholders; staff may read only `type == 'expense'` rows, so their queries filter on it.
- **Updated** only the `remark` field for session-source rows by staff. Admins correct the amount and payment of session and snack income (which ripples to the linked bill and stock entries), and edit every field of a manual row: type, date, category, amount, payment, description and remark.

Indexed on `(businessMonth ASC, businessDate DESC)`, and on `(type ASC, businessDate DESC)` for the staff expense list.

### `stockItems/{id}` and `stockMovements/{id}`

The snack catalogue and its ledger. Every change to a shelf count is a movement:

- `sale`: sold at the counter or on a bill. The only source for snack revenue and profit.
- `restock`: units added.
- `adjust`: a count corrected to what the shelf holds; `delta` is the signed change.
- `loss`: snacks that left the shelf without reaching a bill (taken and forgotten). The count drops by `qty` (`delta` is `-qty`), `amount` is the loss at purchase value (`qty × unitCost`, absent when the snack has no purchase value) and `note` says what happened. Losses show on the Stock page only; they never reach the accounts ledger.

Staff append movements; admins correct a movement's quantity and figures or delete it, and the shelf count follows.

### `games/{id}`

The games shelf, world-readable, curated by staff. Each game has a how-to-play `description`, `images` (data URLs or https links) and an optional `scorer`, the setup of its score calculator:

```ts
{
  mode: 'rounds' | 'sheet',        // a score per round, or counts per category
  winner: 'highest' | 'lowest',
  target?: number,                 // the game ends once a total reaches it
  minPlayers: number, maxPlayers: number,   // 1–12
  categories: { name: string; points: number }[],   // sheet mode: total = Σ count × points
  quickAdds: { label: string; value: number }[],    // rounds mode: one-tap amounts
  allowNegative: boolean,
}
```

The Flip 7 record is marked `calculator: 'flip7'` (or found by name) and always has a calculator: the built-in Flip 7 setup until staff save their own. Calculators play at `/play/<game id>`; Flip 7 keeps `/play/flip7`, the address on the table QR codes.

### `events/{id}`

Events on the website's home page: tournaments, game nights and screenings, upcoming or already over. Admin-managed.

```ts
{
  title: string,                   // ≤ 80
  date: 'yyyy-MM-dd',              // the business day it happens on (its first)
  endDate?: 'yyyy-MM-dd',          // last day, for an event over several days; ≥ date
  startTime?: 'HH:mm', endTime?: 'HH:mm',
  description: string,             // ≤ 600
  entry?: string,                  // ≤ 40, e.g. "₹200 per team"
  link?: string,                   // https only
  image?: string,                  // poster or photo, JPEG data URL, ≤ 300 kB
  published: boolean,
  createdAt: Timestamp,
}
```

Published events are world-readable; the site queries `published == true` and splits them on the current business day: events whose last day (`endDate ?? date`) is today or later are listed under "What's on", the rest under "Lately at the lounge", most recent first.

### `settings/pricing`

Hourly rates: `{ ps4: number; board: number; pool: number }`. Single doc, live-subscribed. Edits are admin-only.

### `settings/tableModes`

The mode of the splittable board table: `{ large: 'split' | 'full' }`. Single doc, live-subscribed.

Transition guards (enforced in Firestore rules and the UI):

- `'split' → 'full'` requires no active session in `sessions/board-large-A` or `sessions/board-large-B`.
- `'full' → 'split'` requires no active session in `sessions/board-large-full`.

### `settings/whitelist`

`{ emails: string[] }` — the canonical list of staff/admin emails. Read by Firestore rules to decide whether an authenticated user is allowed in at all.

### `users/{uid}`

Profile + role. `role` is `'admin' | 'staff'`. Created on first sign-in (server-side rule check happens against `settings/whitelist` first; if not whitelisted, sign-in is rejected).

### `public/floorStatus`

A single doc, the **only** publicly-readable document in the project. Maintained by the `syncFloorStatus` Cloud Function. Contains:

```ts
{
  updatedAt: Timestamp,
  tableMode: 'split' | 'full',
  stations: Array<{ id: string; status: 'available' | 'occupied' }>,
}
```

No names, phones, bills, or session IDs. Safe to share the `/status` URL with customers.

## Indexes

Declared in [`firestore.indexes.json`](../firestore.indexes.json). Composite:

- `sessionLog`: `businessMonth ASC, startTime DESC`
- `accounts`: `businessMonth ASC, businessDate DESC`
- `guests`: `name ASC` and `phone ASC` (single-field — automatic, listed for documentation)

## "Business day" rule

Sessions that start between 00:00 and 05:59 local time count as the _previous_ calendar day for accounting and sorting purposes. This is centralised in [`src/lib/businessDay.ts`](../src/lib/businessDay.ts) and applied on every `sessionLog` and `accounts` write via the `businessDate` and `businessMonth` fields.
