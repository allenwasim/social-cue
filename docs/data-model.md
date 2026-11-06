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
- **Updated** only the `remark` field for session-source rows; full edit for manual rows.

Indexed on `(businessMonth ASC, businessDate DESC)`, and on `(type ASC, businessDate DESC)` for the staff expense list.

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
