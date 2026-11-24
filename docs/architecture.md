# Architecture

## Shape

A single-page React app talking directly to Firestore over `onSnapshot`, with one tiny Cloud Function that maintains a sanitized public mirror of the floor state.

```
  Browser (React)                  Firebase
  ┌──────────────┐                 ┌──────────────────────────┐
  │  Pages       │ ─── snapshot ─► │  Firestore collections   │
  │  Hooks       │ ◄── snapshot ── │   sessions/              │
  │  Zustand UI  │                 │   guests/                │
  │              │  Google sign-in │   sessionLog/            │
  │              │ ──────────────► │   accounts/              │
  │              │                 │   settings/{...}         │
  └──────────────┘                 │   users/                 │
         │                         │   public/floorStatus  ◄──┐
         │  read-only fetch        └──────────────────────────┘
         ▼                              ▲
  ┌──────────────┐                      │
  │ /status page │ ─────────────────────┘
  │   (TV)       │                   ┌──────────────────────────┐
  └──────────────┘                   │  Cloud Function          │
                                     │   syncFloorStatus()      │
                                     │   trigger: sessions/*    │
                                     │   trigger: settings/...  │
                                     └──────────────────────────┘
```

## Seams

| Seam                               | What lives there                                             |
| ---------------------------------- | ------------------------------------------------------------ |
| `src/lib/firebase.ts`              | Firebase initialization. Nothing else imports `firebase/*`.  |
| `src/lib/schemas.ts`               | zod schemas. Every Firestore read parses through here.       |
| `src/lib/billing.ts`               | Pure billing math. No Firestore, no React.                   |
| `src/lib/businessDay.ts`           | The "6 AM rollover" rule. One place, everyone uses it.       |
| `src/lib/stations.ts`              | Station registry and rate multipliers. Static.               |
| `src/hooks/*`                      | One hook per Firestore concern; emits already-validated data |
| `src/store/useUIStore.ts`          | UI-only state (active modal, theme, panel)                   |
| `firestore.rules`                  | Authoritative access policy                                  |
| `functions/src/syncFloorStatus.ts` | The only server-side write to `public/floorStatus`           |

## Why these choices

- **No state-management library for data.** Firestore's `onSnapshot` already gives us live state. Mirroring it into Redux/RTK Query buys nothing for an app this size and doubles the source of truth.
- **zod at the boundary.** Firestore is schemaless. Without a runtime parse, every consumer has to assume shape; with it, the rest of the app can use plain TS types and trust them.
- **One Cloud Function.** Everything else is client-side. The function exists only because the public `/status` doc needs a write the client cannot be trusted to make on its own (it strips PII).
- **CSS Modules + tokens.** Tailwind, styled-components, etc. are not worth their weight here. A small set of brand primitives in `components/ui/` plus per-component modules keeps the styling local and the bundle small.
- **Split-table state lives in Firestore, not in code.** The fact that the large board is currently `split` or `full` is operational state, not config. It needs to survive deploys and be writeable by an admin without a release.

## Public website

`/home` is the marketing site and `/shelf` its games shelf. Together they read only world-readable data: the `public/floorStatus` doc and published `events` (home), and the `games` collection (shelf and the `/play/<game>` score calculators). Staff manage events and games from the panel's Website section (`/website`; events are admin-only). Both share one frame, `SitePage` (header, footer, skip link); on `/shelf` its section links point back to `/home#…`.

- **One pure view.** `src/components/marketing/HomeView.tsx` renders the whole home page from props (floor status, upcoming events and the clock). The events section is absent when there are none, including at build time, and the header's Events link comes and goes with it. `src/pages/HomePage.tsx` is a thin container that subscribes to Firestore and the clock and passes them in. Nothing in the view touches Firebase, `window` at render time, or the current time. Guest reviews are static data in `src/lib/reviews.ts`.
- **Prerendered at build.** After the client build, `src/prerender/entry.ts` is built for Node and `scripts/prerender.ts` renders the view to `dist/home.html`: the built `index.html` with /home's own head (title, description, canonical URL, Open Graph, schema.org JSON-LD from `src/lib/seo.ts`) and the full page markup in `#root`. Crawlers, link previews and first paint get the real page without running JavaScript.
- **Hydrated in place.** `src/main.tsx` calls `hydrateRoot` when `#root` already has markup and `createRoot` otherwise. The prerender renders the same state the browser's first render has (floor still loading, clock `null` via `useClock`), so the markup is adopted as-is. `src/prerender/home.test.tsx` fails on any hydration mismatch, and the build fails if the prerendered markup uses a CSS-module class the client stylesheet does not define.
- **Served by a rewrite.** `firebase.json` rewrites `/home` to `/home.html` (no-cache) ahead of the SPA catch-all. Every other route still gets an empty shell.
- **Link previews.** The share images are drawn from the site's own components in `src/share-cards/` and rendered to `public/share/` by `pnpm share-cards` (Vite plus headless Chrome; commit the output). The website card is the og:image of `/home` and of the plain shell. The staff panel has its own: the build keeps the plain shell as `dist/site.html` and rewrites `dist/index.html` with the staff head (`STAFF_META`: title, staff card, `noindex`). It has to be `index.html` because Hosting serves that file for `/` before any rewrite. The `admin` site serves it for every route except `/home` and the public pages its old table QR codes open (`/shelf`, `/status`, `/play/<game>`, `/games/<game>`), which get `site.html`. The `website` site serves `site.html` everywhere except `/home`, `/login` and `/floor`. The app is the same in every shell; only link previews and search engines see the difference.
- **Installing the staff app.** Only the staff shell links the web app manifest (`/manifest.webmanifest`), so the public website is never offered as an app. Each Hosting site answers that path with its own copy from `public/manifests/`. They share one app identity (`id: "/"`) and differ only in where the app opens: `/` on the admin site, and `/login` on socialcue.in, where `/` belongs to the website (the login page goes straight on to the floor for a signed-in account, and shows nothing while the session is checked). `src/lib/webAppManifest.test.ts` holds this together. On staff pages, `InstallAppPrompt` offers the install: Chrome, Edge and Samsung Internet get an Install button that replays the browser's `beforeinstallprompt` (captured at startup in `src/lib/installPrompt.ts`), and iPhones and iPads get the Share → Add to Home Screen steps. It never shows inside the installed app, and "Not now" quiets it for two weeks.
- **Two Hosting sites, one build.** The same `dist/` deploys to two sites in the project. `admin` (`socialcueadminpanel.web.app`) is where staff work. The staff floor lives at `/floor` (`FLOOR_PATH`), and `/` forwards to it in the app; it isn't `/` itself because on socialcue.in a reload there, as the installed app does, would hit the website's redirect. `website` (the custom domain `socialcue.in`, also reachable as `thesocialcue.web.app`) is the public address: its only difference is a temporary (302) redirect from `/` to `/home`, so a visitor typing the bare domain lands on the website rather than the staff sign-in. Staff routes are untouched on both. Canonical URLs, Open Graph tags, structured data and the sitemap all name `https://socialcue.in` (`SITE_ORIGIN` in `src/lib/seo.ts`), so search engines treat the other copies as duplicates of it.

## Build & deploy

- `pnpm build` runs `tsc`, the Vite client build to `dist/`, then `build:prerender` (SSR build of `src/prerender/entry.ts` to `dist-ssr/`, write `dist/home.html`, `dist/site.html` and the staff `dist/index.html`, delete `dist-ssr/`).
- `firebase deploy --only hosting` ships `dist/` to both Hosting sites (targets `admin` and `website`, mapped in `.firebaserc`).
- `firebase deploy --only firestore:rules,firestore:indexes` ships the rules + composite indexes.
- `firebase deploy --only functions` ships the floor-status syncer.
