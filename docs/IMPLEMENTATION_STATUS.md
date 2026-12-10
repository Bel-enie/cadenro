# Implementation status

**Project:** Cadenro (spec name "Demanova") · **Team:** Offscript · **Updated:** 10 December 2026

Ledger states: `DONE` (with evidence), `IN_PROGRESS`, `BLOCKED` (exact blocker), `NOT_STARTED`, `DEFERRED`. Percentages are deliberately not used.

## Phase gates

| Phase | State | Evidence |
|---|---|---|
| 0. Audit & foundation | DONE | Repo was spec-only; from-scratch Next.js 16 + PostgreSQL build. Config fails closed on bad mode combinations (`tests/unit/config.test.ts`, T37). Migrations apply on a fresh real PostgreSQL in every integration run. Auth, roles and tenant scoping tested (`tests/integration/*`, T29 cases). |
| 1. Student commerce | DONE | Catalog, storefront, cart, server quote and transactional hold. `tests/integration/reservations.test.ts` (T03–T08 on real PostgreSQL concurrency), `catalog.test.ts` (T02 reads, T22 menu versioning, T23 capacity edits). |
| 2. Payments | DONE for mock; BLOCKED for Novac | Adapter + labelled mock, checkout, independent verification, ledger, mismatch/excess/quarantine/late-payment handling: `payments.test.ts` (T09–T17, T33). **T34 BLOCKED**: no official Novac contract or sandbox credentials (`novac-contract.md`). |
| 3. Vendor operations | DONE | KPIs, orders, kitchen board, deterministic planner + approval, scanner, menu, service days, ledger/CSV, staff, notifications via outbox: `fulfilment.test.ts` (T18–T21, T30, T38), `planner.test.ts` (T24–T26), smoke T35. |
| 4. Presentation | DONE | Food-first visual identity (warm tomato/saffron palette, display serif, original SVG dish illustrations). Landing page is an 8-section product tour (hero with live figures, ecosystem strip, today's menu, three steps, kitchen preview, kitchen tools, FAQ); engineering detail on How it works and For kitchens. Sample mode shown as one badge; seeded kitchens labelled sample. Student/vendor/admin workspaces, grouped vendor navigation, 404/error pages. 81-check cross-role HTTP smoke (`npm run e2e:smoke`) plus headless-Chrome screenshots at 1440, 1024, 768 and 390 px (`test-report.md`). Remaining visual gaps listed in `known-limitations.md`. |
| 5. P1 improvements | NOT_STARTED | Forecasting, Gemini copilot, inventory, advanced analytics. The app is fully useful without them; the UI says they are not enabled. |
| 6. Pilot & release | Demo DEPLOYED (evidence in `deploy-vercel.md` and `test-report.md`); pilot NOT_STARTED | Production deployment at https://cadenro.vercel.app (Vercel also serves it as https://cadenro-mu.vercel.app) from commits `9f91def` and `10e1a68`, built by Vercel with a Neon Postgres attached; `APP_URL` and `CRON_SECRET` set through the CLI. Evidence on 10 December 2026: the 81-check smoke suite passed against the hosted URL after a same-origin bug, found by its first hosted run, was fixed; route, API, sign-in, redirect and header probes also pass. No Novac sandbox; no consenting vendor; this is a hosted demo, not a pilot. `pilot-evidence.md` records the measurement plan only. |

## Capabilities by priority

### P0

| Capability | State | Where | Evidence |
|---|---|---|---|
| Schema with money/capacity invariants (integer kobo, four states, CHECK constraints, append-only ledger/audit) | DONE | `db/migrations/0001_core.sql` | `schema.test.ts`; constraints exercised by every integration test |
| Fail-closed configuration and mode badges | DONE | `src/lib/config.ts`, `src/components/mode-badges.tsx` | T37 unit tests; badges on every surface |
| Accounts, sessions, vendor roles, platform roles, rate limits | DONE | `src/lib/auth.ts`, `session.ts`, `/auth/*`, `/api/v1/auth/*` | Smoke: wrong password 401, anonymous 401/307, role denials 403 |
| Public marketplace and storefront with live window availability | DONE | `/marketplace`, `/vendors/[slug]`, `src/modules/catalog` | `catalog.test.ts`; smoke GETs |
| One-vendor cart, pickup window choice, atomic 10-minute hold with idempotency | DONE | `/app/cart`, `POST /api/v1/orders/hold`, `src/modules/reservations` | T03–T08; smoke |
| Checkout via provider adapter; uncertain-create and outage handling | DONE (mock) | `src/modules/payments/checkout.ts`, `/app/checkout/[orderId]` | T13, T33 |
| Independent server-side verification; browser callback never confirms | DONE | `src/modules/payments/verify.ts`, `POST /orders/:id/verify` | T09–T12, T15–T17; smoke "verify before provider success keeps order unpaid" |
| Hold → allocation conversion, late re-acquisition, paid-unallocated case | DONE | `verify.ts`, `orders/common.ts` | T14a/T14b, T15 |
| Ledger with PRIMARY / EXCESS / UNMATCHED / REFUND classes and cases for every anomaly | DONE | `financial_entries`, `support_cases` | T12, T17; smoke wrong-amount fixture → case |
| Vendor overview (paid vs unpaid holds, deadlines, window fill) | DONE | `/vendor`, `src/modules/analytics` | Smoke GET; figures come from live queries |
| Kitchen board with versioned preparing/ready transitions | DONE | `/vendor/kitchen`, `src/modules/fulfilment` | T18; smoke stale-version 409 |
| Deterministic production planner with exact infeasibility and approval staleness | DONE | `src/modules/planning/planner.ts`, `/vendor/planner`, landing playground | T24–T26 unit; smoke planner API |
| Durable student notifications and vendor notifications via outbox | DONE | `src/modules/notifications`, `jobs` | T30; smoke "durable ready notification" |
| Signed, expiring, single-use pickup token (QR + manual), rotation, rate limits | DONE | `fulfilment/tokens.ts`, `/api/v1/orders/:id/collection-token` | T19–T21 |
| Staff scanner: preview, atomic redeem, replay, rejection of duplicates and wrong vendor | DONE | `/vendor/pickup`, `pickup/validate|redeem` | T19, T20, T38; smoke |
| Reconciliation view and CSV export (formula-injection safe) | DONE | `/vendor/transactions`, `transactions.csv` | Smoke CSV contains PRIMARY entry; kitchen role 403 |
| Cancellation request → refund case → evidence-backed refund record | DONE (refund-record half untested) | `requestCancellation`, `/admin/refunds`, `recordConfirmedRefund` | Cancellation half covered by integration tests; admin refund pages render in smoke; the refund-record functions have no automated test yet (see "Gaps") |
| Admin console: health, case queue, vendor approval, audit, jobs, demo reset | DONE | `/admin/*` | Smoke renders all admin pages; demo reset refuses pilot (`assertDemoEnvironment`) |
| Sample seed with 24-portion planner fixture, labelled fictional tenants, `SEED_VERSION` tracked in `app_meta`, reset refusing pilot | DONE | `src/modules/demo/seed.ts`, `scripts/seed.ts`, `demo-reset.ts`, `scripts/prepare-deploy.ts` | `npm run demo:reset` output in `test-report.md`; prepare-deploy re-seeds a hosted database only when the version changes |
| Background jobs: hold expiry, payment polling with backoff, outbox dispatch, no-show flagging | DONE | `src/modules/jobs`, `/api/v1/jobs/run`, dev ticker | T08, T30, T38 |
| Landing page: hero with live figures, ecosystem strip, live menu, three steps, kitchen preview, FAQ; evidence (cited), oversell safeguards and planner playground on the detail pages | DONE | `src/app/(marketing)/page.tsx`, `how-it-works/page.tsx`, `for-vendors/page.tsx` | Smoke GET; no metrics claimed; sources linked; screenshots at four widths |
| Real Novac sandbox checkout + verification (T34) | **BLOCKED** | — | No official contract/credentials. Mock is not a sponsor integration. |

### P1 (none started)

| Capability | State | Note |
|---|---|---|
| Walk-in forecasting with real data or labelled scenario | NOT_STARTED | Needs recorded history; UI states "not enabled" |
| Gemini read-only copilot | NOT_STARTED | Would be scoped tools, no payment authority |
| Inventory beyond portion budgets | NOT_STARTED | |
| Advanced analytics | NOT_STARTED | Current analytics are operational counters and the ledger |

### P2 / later

Menu images, email/SMS/push notifications, password reset, multi-campus time zones, end-of-day leftover capture: NOT_STARTED (see `known-limitations.md`).

## Gaps and honest notes

- **Refund confirmation path** (`recordConfirmedRefund`, `rejectRefund`) is implemented with ledger and state effects and exercised through the admin UI forms, but has **no automated test**. T22's integration coverage is the cancellation-request half; the refund-record half is a test to add.
- **T31** (metrics match seeded ledger) is partially covered: the smoke checks the CSV contains the verified payment; there is no assertion comparing dashboard totals to the seed fixture.
- **T32/T40 visual checks** were done with headless Chrome at 1440, 1024, 768 and 390 px; 360 px, keyboard focus order, reduced motion and real devices are still unchecked.
- **Committed and pushed** to `github.com/Bel-enie/cadenro` (private): `3d94315` initial build, `e7ad2d4` food-first redesign and Vercel preparation, `9f91def` demo deployment needs only a database, then the deployment-record commit. No AI attribution lines by the owner's instruction.
- **Hosted evidence.** The 81-check smoke suite passed against `https://cadenro.vercel.app` on 10 December; its first hosted run had failed on a same-origin bug that local runs could not see (`DECISIONS.md`). The scheduled cron has not had its first run yet, and phone widths were checked only against the local build.

## Prioritised next actions

1. Obtain Novac documentation + sandbox credentials through the team channel; implement `novac-provider.ts` against documented operations; run T34; attach redacted evidence.
2. Watch the first scheduled cron run (05:00 UTC daily) under the Vercel project's Crons and Logs tabs; rehearse the two-browser demo on the hosted copy and check it on a real phone.
3. Add integration tests for refund recording (T22 second half) and dashboard-vs-ledger totals (T31).
4. Browser QA on real phones and at 360 px, with keyboard navigation and reduced motion; wire the owner's generated dish and hero images into `menu_items.image_path` once supplied.
5. Pilot preconditions: vendor terms, support channel, consent, `DATA_MODE=pilot` database.
