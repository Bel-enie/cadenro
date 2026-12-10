# Decisions log

Dated record of choices, deviations from the PRD/TRD, and the evidence behind them. Newest first within each date.

## 2026-12-10

- **Project name is Cadenro.** The user renamed the product from the working name "Demanova" to **Cadenro** (Team Outlier unchanged). The spec documents in `docs/` still say Demanova; code, UI and new docs use Cadenro. Order references use the prefix `CDN-`.
- **Repository started from scratch.** The folder contained only the five spec files; there was no existing code, dependencies, database or migrations to preserve.
- **Stack: Next.js 16.5 (App Router, TS strict) + PostgreSQL via `pg` with hand-written SQL migrations.** Deviation from the TRD's proposed Supabase Auth + Prisma: no Supabase project or credentials exist, and the P0 invariants are easier to prove with explicit SQL transactions, row locks and CHECK constraints than through an ORM. Auth is scrypt passwords + opaque server-side sessions (HTTP-only cookie). Supabase remains a valid future hosting choice for the database.
- **Local database: `embedded-postgres` (real PostgreSQL 18 binaries).** No PostgreSQL or Docker is installed on the build machine. `npm run db:start` runs a persistent local server for development; integration tests start a disposable one per run. No SQLite anywhere.
- **Novac integration: BLOCKED, mock only.** No official docs or sandbox credentials were available. Nothing about Novac's API has been guessed. `PAYMENT_MODE=novac_*` is refused at boot while `NOVAC_ADAPTER_IMPLEMENTED` is false. See `docs/novac-contract.md`. The mock provider is labelled on every surface. T34 cannot pass.
- **Webhook ingress exists but trusts nothing.** `/api/v1/webhooks/novac` dedupes and records payloads and may only trigger independent verification. With no documented signature it can never confirm money.
- **Pickup unit = one meal portion** (TRD §5.1 default). An order of `q` portions consumes `q` units of its window.
- **Platform fee defaults to ₦0** (`PLATFORM_FEE_KOBO=0`). The order model carries a separate `fee_kobo` so a disclosed fee can be switched on later without schema change.
- **Allocation exceptions are support cases** of type `PAID_UNALLOCATED` rather than a separate `allocation_exceptions` table. Same information, one queue for operators. The order's `allocation_state` still goes `EXCEPTION → RESOLVED` explicitly.
- **Amount/currency mismatch is recorded as an `UNMATCHED` ledger entry** (money verified as received, not credited as the order's primary payment) plus an `AMOUNT_MISMATCH` case. The order stays `PENDING`. This keeps "money received" distinct from "order paid" as the TRD requires.
- **Collection-token lifetime** is `max(now + 30 min, promised_end + grace)`. The TRD's `min(..., 30 min)` would expire a code issued an hour before pickup; rotation is always available to the owner and revokes the previous code.
- **Started kitchen work is modelled from `PREPARING` orders**, not a separate `production_batches` table: each preparing order becomes a started batch (start = `preparing_at`, duration = the item's prep time) that the planner never moves. Approved plans are stored as JSON snapshots with the input hash.
- **Plan approval hash excludes the clock.** A plan goes stale when paid demand, capacity or kitchen state changes, not merely because a minute passed; placement itself still uses the current time.
- **Vendor-side notifications are delivered by the outbox worker** (at-least-once with dedupe keys); student-facing notifications are written in the same transaction as the state change so they can never be lost.
- **Development job ticker.** `instrumentation.ts` runs the job pass every 15 s under `next dev`. In production a scheduler must call `/api/v1/jobs/run` with the job secret. Correctness never depends on either: expiry and redemption are decided by DB state and clock inside each transaction.
- **Failed scan attempts are logged after the redemption transaction**, never inside it: logging inside blocked on the order lock the transaction itself held (FK check), which the T20/T38 integration tests exposed as a hang.

### Later on 2026-12-10 (UI and delivery phase)

- **Staff and admin mutations are Next.js server actions**; student commerce calls go through `/api/v1` route handlers with `Idempotency-Key` headers. Both paths call the same module functions, which re-check membership/role server-side; the UI layer only shapes form data and routes `?ok=`/`?error=` messages back. A JSON `POST /api/v1/auth/sign-in` exists alongside the form so API clients and the smoke test share the same cookie session.
- **Returning from checkout never marks anything paid.** The mock checkout page's actions settle the provider's own table and then *ask* the server to verify; the order page polls `POST /orders/:id/verify`, which also only triggers a server-side check.
- **Pickup QR is rendered server-side** as a PNG data URL by the collection-token route; the browser never computes or stores the token beyond displaying it.
- **Browser cart uses `useSyncExternalStore`** over `localStorage` (undefined until hydrated) rather than effects, to satisfy React's `set-state-in-effect` rule and avoid hydration flashes. The cart is advisory: the hold request carries only item ids, quantities and menu versions.
- **Demo credentials are shown on the sign-in page in demo mode only.** The seed refuses pilot mode, so the accounts cannot exist there (AGENTS.md: safe non-production mechanism).
- **Bug found by the HTTP smoke test, fixed and regression-tested:** `date + $3` with an untyped `pg` parameter raised "operator is not unique" in `loadDays`; now `$3::int`, with `tests/integration/catalog.test.ts` covering storefront reads, T22 and T23 (previously untested through the DTO layer).
- **Flaky assertion fixed:** the T21 tamper test replaced the last signature character with "A", which was a no-op ~1.5% of the time; it now flips to a different character deterministically.
- **No real-browser visual QA** in this environment; recorded as a limitation rather than claimed.
