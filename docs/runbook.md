# Runbook

Small operational tasks the developer or owner does occasionally. Each entry assumes the local repo is checked out and `pnpm install` has been run.

## Add a new staff or admin email

1. Sign in as an existing admin.
2. Go to `/admin` → **Allowed Emails** → add the email.
3. Tell the new user to sign in with Google. They land as `staff` by default.
4. To promote to admin: `/admin` → **Admins** → "Promote".

The change takes effect immediately; no deploy required.

## Change an hourly rate

Sign in as admin → `/pricing` → edit the value → save. Live for every station immediately. Sessions already in progress keep their snapshotted rate; only new sessions pick up the change.

## Toggle the large board between split and full

The floor page has a control on the large-table card:

- "Switch to Full" — only enabled when both halves (A and B) are idle.
- "Switch to Split" — only enabled when the full table is idle.

If the UI is broken or stuck, an admin can override at `/admin` → **Table Mode**.

## Recover a stuck session

If a session was started by mistake and the station is "stuck" occupied:

1. Open the floor page as admin.
2. Tap the station card → opens the session modal.
3. Use "Stop & Bill" → set the bill to `0` if needed → "Confirm & Reset".

This deletes the `sessions/{stationId}` doc and writes a zero-value `sessionLog` entry (which is auditable, unlike a silent delete).

## Add a new station

1. Edit [`src/lib/stations.ts`](../src/lib/stations.ts), append a new `StationDef`.
2. Add the SVG in [`src/components/floor/svg/`](../src/components/floor/svg/).
3. Update the floor grid in [`src/components/floor/FloorPlan.tsx`](../src/components/floor/FloorPlan.tsx) to place the new station.
4. Add it to the `floorStatus` mirror payload in [`functions/src/syncFloorStatus.ts`](../functions/src/syncFloorStatus.ts).
5. Tests, typecheck, build, deploy.

## Change the venue's hours, phone number or address

Edit [`src/lib/venue.ts`](../src/lib/venue.ts). The website's hours table, buttons, footer and the structured data search engines read are all generated from it. Then build and deploy hosting.

## Update the guest reviews on the website

Edit [`src/lib/reviews.ts`](../src/lib/reviews.ts). Copy each review word for word from the venue's Google listing; cut long ones with "…" and use the guest's first name and surname initial. The carousel adds dots and arrows for however many there are. Then build and deploy hosting.

## Update the link-preview images

What a shared link shows (WhatsApp, Instagram, iMessage, Facebook and the rest) comes from two 1200 × 630 cards: `public/share/website.jpg` for socialcue.in and `public/share/staff.jpg` for the staff panel. They are drawn from the site's own components in `src/share-cards/`, so a change to the logo, colours, hero photo or floor drawings carries over.

1. Edit the cards in `src/share-cards/ShareCards.tsx` and `ShareCards.module.css`. To look at them while you work, run `pnpm dev` and open `/src/share-cards/index.html`.
2. `pnpm share-cards` renders both JPEGs (needs Google Chrome; set `CHROME_PATH` if it lives somewhere unusual). Commit them, then build and deploy.
3. Chat apps cache previews for days. To refresh a link early, paste it into the Facebook Sharing Debugger (also used by WhatsApp and Instagram) and press **Scrape Again**.

## Connect socialcue.in (GoDaddy) to the website

The website has its own Hosting site, `thesocialcue` (see docs/architecture.md → Public website). Connect the domain to that site, not to `socialcueadminpanel`, or the bare domain opens the staff sign-in.

1. Firebase Console → Hosting → **thesocialcue** → **Add custom domain** → `socialcue.in` → **Continue** → **Quick Setup**. Keep the records screen open; when it and these steps disagree, the screen wins.
2. Add `www.socialcue.in` the same way, with the option to redirect it to `socialcue.in`.
3. GoDaddy → **Domain Portfolio** → socialcue.in → **DNS**:
   - Edit the **A** record for `@` (often shown as "Parked") to the IP Firebase shows (currently `199.36.158.100`); delete any other A records for `@`.
   - Delete any **AAAA** records — Firebase cannot issue the certificate while they exist.
   - **Add New Record → TXT**, name `@`, value exactly as Firebase shows (`hosting-site=…`). It must stay forever; Firebase uses it to renew the certificate.
   - Replace GoDaddy's default `www` **CNAME** (pointing to `socialcue.in`) with a **CNAME**, name `www`, value `thesocialcue.web.app` — what Firebase's setup screen for www.socialcue.in asks for. Not an A record.
   - Make sure domain **Forwarding** is off.
4. Back in Firebase, **Verify**. Expect "Connected" within a few hours (up to 24), and the certificate up to 24 hours after that.
5. Then switch the site's own addresses: `SITE_ORIGIN` in [`src/lib/seo.ts`](../src/lib/seo.ts), the URLs in [`public/robots.txt`](../public/robots.txt) and [`public/sitemap.xml`](../public/sitemap.xml), and the `og:image` fallback in [`index.html`](../index.html). Build and deploy.
6. Add socialcue.in to Google Search Console and submit `https://socialcue.in/sitemap.xml`; update the Google Business Profile and Instagram links.
7. Only if staff should sign in on socialcue.in: add it under Firebase **Authentication → Settings → Authorized domains**. Without it, "Continue with Google" fails there with `auth/unauthorized-domain`. Done on Nov 23, 2026; `www.socialcue.in` needs no entry because it redirects to `socialcue.in`.

   Staff sign in at `socialcue.in/login` and land on the floor. On this domain `/` belongs to the website (Hosting redirects it to `/home`), so reloading the floor page opens the home page; `socialcue.in/login` leads straight back to the floor for a signed-in account. Every other staff page reloads in place. For a staff address with no such catch, give the admin site its own subdomain (for example `admin.socialcue.in` on `socialcueadminpanel`) and authorize that instead.

## Rotate the seed admin

Run `pnpm tsx scripts/seedAdmin.ts <email>` with a service account key in `GOOGLE_APPLICATION_CREDENTIALS`. The script is idempotent — running it twice with the same email is a no-op.

## Deploy

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm test:rules
pnpm deploy:rules     # if firestore.rules / firestore.indexes.json changed
firebase deploy --only functions   # if functions/ changed
pnpm deploy:hosting   # ships dist/ to both Hosting sites
```

## Emergency: revoke a compromised account

1. Firebase Console → Authentication → find the user → disable.
2. Repo: remove their email from `settings/whitelist.emails` via `/admin`.

Disabling the auth account alone is enough to block sign-in immediately. The whitelist removal prevents them from being re-added later by mistake.

## Exporting data

CSV/Excel exports for session log and accounts live in the respective pages, with a date-range picker.
