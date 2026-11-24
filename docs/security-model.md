# Security Model

## Identities

| Identity         | How they sign in           | What they can do                                                                                           |
| ---------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Anonymous        | n/a                        | Read only `public/floorStatus`. Nothing else.                                                              |
| Whitelisted user | Google sign-in             | Promoted to `staff` or `admin` based on their `users/{uid}` doc                                            |
| `staff`          | Whitelisted Google account | Floor / Guests / Session log / Pricing (read) / Sessions / Expenses (log and read expenses — never income) |
| `admin`          | Whitelisted Google account | Everything `staff` can, plus Accounts / Analytics / Dashboard / Admin / Pricing (write) / table-mode flip  |

## How "whitelist" works

`settings/whitelist.emails` holds the list of allowed addresses. **Firestore rules** read this on every request — the check is server-side. The client cannot bypass it by skipping a UI guard.

A user signing in for the first time:

1. Google sign-in succeeds — they have a `uid` and `email`.
2. The client attempts to read `settings/pricing` (or any non-public doc).
3. Rules check: is `request.auth.token.email` in `settings/whitelist.emails`?
4. If no → read denied → app signs them out and shows a "not authorized" message.
5. If yes → on first authorized read, a `users/{uid}` doc is created with `role: 'staff'` by default (admins are promoted manually).

## Seed admin

The very first admin is seeded by [`scripts/seedAdmin.ts`](../scripts/seedAdmin.ts), which uses the Firebase Admin SDK and a service-account key to:

1. Add their email to `settings/whitelist.emails`.
2. Create `users/{uid}` with `role: 'admin'`.

After that, admins promote each other from the Admin page.

## Public `/status` page

Risky behavior in the old app: anonymous users could `onSnapshot` the `sessions/*` collection and see guest names, phone numbers, and live bills. Fixed by:

1. Firestore rules deny anonymous reads on every collection except `public/floorStatus`.
2. `public/floorStatus` is written only by the `syncFloorStatus` Cloud Function — never by the client. The function strips everything to `{ id, status }`.
3. The `/status` route reads only that single doc.

Sharing the `/status` URL is therefore equivalent to sharing what's painted on the wall.

## Website content

Besides `public/floorStatus`, two collections are world-readable because the public website shows them:

- `games`: every document. Staff write.
- `events`: only documents with `published == true`, so a visitor's query must filter on it. Drafts are readable by admins alone, and only admins write. Writes must match the event shape exactly (known keys, bounded text, an `https://` link, a JPEG data-URL poster of at most 300 kB), so a compromised or careless client can't publish arbitrary fields or script links. The website opens event links with `rel="noopener noreferrer"`.

## Rules unit tests

`tests/rules/*.test.ts` (run via `pnpm test:rules`) exercises the rules under each identity. Required scenarios:

- Anonymous can read `public/floorStatus`; nothing else.
- Authed-but-not-whitelisted user is denied everywhere.
- `staff` cannot write to `users`, `settings/pricing`, `settings/whitelist`; in `accounts` they may only create session/stock income rows and manual expenses, and read only expense rows.
- `staff` can delete an unpaid `sessionLog` entry only in the write that hands it to a new session (`carriedLogId`).
- `admin` can write to all of the above.
- Mode flip on `settings/tableModes` is denied if the relevant guarded session doc exists.
- Only the function service account can write `public/floorStatus`.
- Anyone can read published `events`; drafts stay hidden from visitors, staff and shareholders; only admins write, and malformed events are refused.

The rules file is the source of truth; if you change it, the tests must update with it.
