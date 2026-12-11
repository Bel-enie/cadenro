# Cadenro

**Demand meets intelligence.** Campus food pre-ordering with independently verified payment, capacity-aware pickup windows, a deterministic kitchen production planner and single-use pickup codes. Built by **Team Offscript** for the GDG OAU Builders Jam 2026 (the specification documents in `docs/` still use the working name "Demanova").

> Status in one line: the full student → payment verification → kitchen → single-use handover → reconciled ledger loop works end to end against a real PostgreSQL database and **Novac's test environment** (real sandbox checkout and server-side verification, reference `CDN-HW7H-65AP-PAY1`; no real money). Live payments are not enabled; see `docs/NOVAC_INTEGRATION.md`. No pilot has run and no outcome metrics are claimed.

## What it does

| Role | Where | What works |
|---|---|---|
| Public | `/`, `/marketplace`, `/vendors/[slug]`, `/how-it-works`, `/for-vendors`, `/help`, `/privacy`, `/terms` | Product tour with live seeded data, interactive planner playground, vendor storefronts with live window availability |
| Student | `/app` | Cart (one vendor), pickup-window choice, atomic 10-minute hold, checkout, server-side payment verification, live order status, durable alerts, QR + manual pickup code, cancellation requests |
| Vendor staff | `/vendor` | Overview KPIs (paid vs unpaid holds), orders queue, kitchen board, deterministic production planner with approval, pickup scanner (camera + manual), menu versioning, service days/windows/budgets, ledger + CSV, staff roles |
| Platform support/admin | `/admin` | Health counters, case queue, evidence-backed refund recording, vendor approval/suspension, append-only audit log, job runner, demo reset (demo mode only) |

While the app runs on seeded data with simulated payments, every page carries a **Sample mode** badge and seeded kitchens are marked as sample kitchens; the badge disappears only in a pilot configuration with a real provider.

## Stack

Next.js 16 (App Router, server actions, route handlers) · React 19 · TypeScript strict · Tailwind CSS 4 · PostgreSQL via `pg` with hand-written SQL migrations · Zod · Vitest · `embedded-postgres` for a real local database (no Docker needed). Money is stored as integer kobo; times in UTC and shown in West Africa Time.

## Setup

```bash
npm install                 # approves the two postinstall scripts listed in package.json "allowScripts"
cp .env.example .env        # then fill in the values below
npm run db:start            # real local PostgreSQL in .data/pg (leave running)
npm run db:migrate
npm run db:seed             # fictional demo tenant; refuses pilot mode
npm run dev                 # http://localhost:3000
```

Environment variable names (values never go in the repo):

| Name | Purpose |
|---|---|
| `APP_URL`, `APP_ENV` | Public origin (used for same-origin checks) and `development` / `test` / `production` |
| `DATA_MODE` | `demo` (fictional tenants, mock payments allowed) or `pilot` |
| `PAYMENT_MODE` | `mock` (demo only, simulated) · `novac_sandbox` (Novac test environment) · `novac_live` (needs pilot data, live keys and `ENABLE_LIVE_CHECKOUT=true`) |
| `DATABASE_URL` | PostgreSQL connection string (`npm run db:start` prints a local one) |
| `PICKUP_SIGNING_SECRET`, `JOB_AUTH_SECRET` | ≥ 32 random characters each, different from each other |
| `HOLD_TTL_SECONDS`, `PLATFORM_FEE_KOBO` | Hold lifetime (default 600) and disclosed fee (default 0) |
| `NOVAC_PUBLIC_KEY`, `NOVAC_SECRET_KEY` | Novac keys for the provider modes (server-side only; test keys in sandbox). Optional: `NOVAC_API_BASE_URL`, `NOVAC_WEBHOOK_ALLOWED_IPS` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional "Continue with Google". Off unless both are set; register `<APP_URL>/api/v1/auth/google/callback` as the redirect URI |
| `ENABLE_LIVE_CHECKOUT`, `ENABLE_AI`, `ENABLE_FORECAST`, `GEMINI_API_KEY` | Live-payment opt-in and P1 features; all off |

Invalid combinations fail at boot (for example mock payments outside demo mode).

## Commands

| Command | What it does |
|---|---|
| `npm run lint` / `npm run typecheck` | ESLint (Next + React hooks rules) / `tsc --noEmit` |
| `npm test` | Unit tests (planner, config, money/time) |
| `npm run test:integration` | Integration tests on a disposable real PostgreSQL (concurrency, payments, fulfilment, catalog) |
| `npm run test:all` | Both |
| `npm run build` / `npm start` | Production build / serve |
| `npm run e2e:smoke` | Cross-role HTTP journey against a running server (`APP_URL`), 81 checks |
| `npm run qa` | lint + typecheck + all tests + build |
| `npm run demo:reset` | Rebuild the sample tenant, keeping accounts and sign-ins (refuses pilot mode and live payments) |
| `npm run jobs:run` | One pass of hold expiry, payment polling, outbox dispatch and no-show flagging |

## Demo

See `docs/demo.md` for the two-browser walkthrough, fictional accounts (demo database only) and failure fixtures (wrong amount, wrong merchant, provider outage).

## Deploying the demo

The site runs at **https://cadenro.vercel.app** (sample kitchens, Novac test payments with test cards; every page carries the mode badges, and the fictional sign-in accounts are listed on the sign-in page and in `docs/demo.md`). `docs/deploy-vercel.md` records how it was deployed: import the repository into Vercel, attach a Postgres database, push. The build command applies migrations and seeds the sample tenant (and rebuilds it when `SEED_VERSION` in `src/modules/demo/seed.ts` changes); a daily cron plus an in-request job runner keep holds, payments and notifications moving without a resident process.

## Design

Warm "campus kitchen" palette (tomato red, saffron, cream, espresso), Fraunces display headings, and original SVG dish illustrations in `src/components/food-art.tsx`. No photographs are used until a vendor grants image rights.

Logo and brand assets: `public/brand/` and `docs/brand.md`. The landing page is a short product tour: hero with live figures, a "Supported by" row, today's menu from the published kitchens, three steps, a live kitchen preview, three kitchens taking pre-orders (the rest under "See all"), an FAQ, a closing call to action over a food photo, and a footer with a sign-up box and "Payments by Novac" (test mode). The engineering detail (what counts as paid, why nothing is oversold, the planner playground, evidence and sources) lives on **How it works** and **For kitchens**. Checked in headless Chrome at 1440, 1024, 768 and 390 px (`docs/test-report.md`).

## Evidence and honesty

- `docs/IMPLEMENTATION_STATUS.md`: ledger of what is DONE (with evidence), BLOCKED, DEFERRED.
- `docs/test-report.md`: commands actually run and their results.
- `docs/known-limitations.md`: what this build does not do.
- `docs/pilot-evidence.md`: no pilot has run; the measurement plan is there.
- `docs/NOVAC_INTEGRATION.md`: the Novac contract as implemented, webhook setup, sandbox evidence and rollback.
- `docs/DECISIONS.md`: dated decisions and deviations from the PRD/TRD.

## Repository layout

```
db/migrations/        SQL schema (constraints enforce the money and capacity invariants)
src/lib/              config, db, auth/session, api helpers, money/time, cart store
src/modules/          catalog, reservations, payments (provider adapter, mock, checkout, verify, webhook),
                      orders, fulfilment (tokens, scanner), planning (deterministic planner), notifications,
                      jobs (outbox), analytics, support, demo seed
src/app/              (marketing) public site · auth · app (student) · vendor · admin · mock-checkout · api/v1
src/components/       UI primitives and feature components
scripts/              local DB, migrate, seed, demo reset, jobs, e2e smoke
tests/                unit and integration suites
docs/                 specifications and evidence documents
```
