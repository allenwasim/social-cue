# The Social Cue

Real-time lounge management for a billiards / board-game / PS4 venue. Tracks live sessions on physical stations, bills guests by time, logs everything, and gives admins analytics and accounting.

## Stack

React 19 + TypeScript (strict) · Vite · React Router 7 · Zustand · Firebase (Auth + Firestore + Hosting + 1 Function) · zod at the data boundary · Vitest + Testing Library + Firebase Rules Unit Testing.

## Quick start

```bash
pnpm install
cp .env.example .env.local   # then fill in your Firebase web config
pnpm dev
```

**Java** is required for the Firestore emulator (used by `pnpm test:rules` and `pnpm emulators`). Install once with `brew install openjdk` and ensure `/opt/homebrew/opt/openjdk/bin` is on your PATH.

## Common scripts

| Command               | What it does                                               |
| --------------------- | ---------------------------------------------------------- |
| `pnpm dev`            | Vite dev server                                            |
| `pnpm build`          | Production build, including the prerendered `/home`        |
| `pnpm preview`        | Preview the production build locally                       |
| `pnpm typecheck`      | `tsc --noEmit` on the whole project                        |
| `pnpm lint`           | ESLint on src + tests                                      |
| `pnpm test`           | Unit / component tests (Vitest)                            |
| `pnpm test:rules`     | Firestore rules unit tests (requires `firebase emulators`) |
| `pnpm emulators`      | Firestore + Auth emulators                                 |
| `pnpm deploy:rules`   | Deploy `firestore.rules` + indexes                         |
| `pnpm deploy:hosting` | Build and deploy both Hosting sites (staff app + website)  |

## Project layout

```
src/
├── lib/         pure modules (firebase, billing, businessDay, stations, schemas)
├── hooks/       one Firestore subscription per concern, typed via zod
├── store/       Zustand stores for UI-only state
├── components/  ui/ · layout/ · brand/ · floor/ · modals/ · panels/
├── pages/       thin route wrappers
├── routes/      auth guards
└── styles/      design tokens + global CSS

functions/       Cloud Function: keeps the public floor-status doc in sync
firestore.rules  the authoritative access policy
docs/            architecture, data model, security model, runbook
tests/           rules tests + unit tests
```

## Docs

- [docs/architecture.md](docs/architecture.md)
- [docs/data-model.md](docs/data-model.md)
- [docs/security-model.md](docs/security-model.md)
- [docs/runbook.md](docs/runbook.md)
- [docs/brand/guidelines.md](docs/brand/guidelines.md)

## Conventions

- Strict TypeScript. `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` are on.
- Every Firestore read goes through a zod schema in `src/lib/schemas.ts`.
- Pure logic (`billing`, `businessDay`, split-table state machine) is tested before any UI is wired to it.
- Commits are feature-scoped: `feat: floor plan`, `feat: session checkout`, `chore: firestore rules`.
