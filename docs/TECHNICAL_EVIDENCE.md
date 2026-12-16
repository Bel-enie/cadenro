<!-- Source: PROJECT_MANIFEST.json. Edit the manifest, then run npm run docs:generate; npm run docs:check fails while this file is out of date. -->

# Technical evidence

Each technical claim, the tests that prove it and the code behind it, then how payments, concurrency, data integrity and access control are built.

[Live app](https://cadenro.vercel.app) · [Why we built Cadenro](https://cadenro.vercel.app/project) · [README](../README.md) · [Project overview](../PROJECT.md) · [Architecture](../ARCHITECTURE.md)

## Last verified

Last checked on 2026-12-16. Checked against the code at commit 4804cce (homepage reviews with stars, pilot readiness on /project, feedback name correction) on 16 December 2026. GitHub Actions runs the same judge on every push: at 4804cce (run 49694498679), all 20 gates and 238 of 238 tests. Each run below names its own date and commit.

- **Local run** (2026-12-16, commit `4804cce`): `npm run judge`. All 20 gates passed: typecheck, lint, 238 of 238 tests, and all 17 claims. Recorded in [JUDGE.md](../JUDGE.md).
- **Hosted run** (2026-12-12, commit `e3fd269`): `npm run e2e:smoke against https://cadenro.vercel.app`. 81 of 81 checks passed in Novac test mode, with a card payment made with Novac's documented test card; 2 checks that need the payment simulator were skipped. Recorded in [docs/test-report.md](test-report.md).

## Claims and their proof

Every claim below is checked on each run of `npm run judge`: the named tests must run, pass, and be at least as many as stated, so a renamed or deleted test fails its claim instead of passing silently.

### Nothing is oversold: two students racing for the last portion or pickup place, exactly one gets it

`tests/integration/reservations.test.ts` T03, T04 (concurrent holds on a real PostgreSQL), T05 (a multi-item hold that fails halfway rolls back everything). `tests/integration/schema.test.ts`: the database itself refuses a portion budget or a pickup counter that would go over its total or below zero

**Checked by** at least 5 passing tests: [`tests/integration/reservations.test.ts`](../tests/integration/reservations.test.ts) with titles matching `/^T0[345]:/`; [`tests/integration/schema.test.ts`](../tests/integration/schema.test.ts) with titles matching `/portion budget|counters below zero/`.

Code: [`src/modules/reservations/index.ts`](../src/modules/reservations/index.ts), [`src/modules/orders/common.ts`](../src/modules/orders/common.ts), [`db/migrations/0001_core.sql`](../db/migrations/0001_core.sql).

### The server sets every price; a changed menu is re-quoted, never charged silently

T07 ignores prices and totals sent by the client; T22 in `catalog.test.ts` re-quotes a cart holding an old menu version; `tests/unit/cart-reconcile.test.ts` never applies a changed price without the student accepting it

**Checked by** at least 4 passing tests: [`tests/integration/reservations.test.ts`](../tests/integration/reservations.test.ts) with titles matching `/^T07:|stale menu version/`; [`tests/integration/catalog.test.ts`](../tests/integration/catalog.test.ts) with titles matching `/editing price bumps the version/`; [`tests/unit/cart-reconcile.test.ts`](../tests/unit/cart-reconcile.test.ts) with titles matching `/changed price is never applied silently/`.

Code: [`src/modules/reservations/index.ts`](../src/modules/reservations/index.ts), [`src/modules/catalog`](../src/modules/catalog).

### An order turns paid only after Cadenro asks the payment provider itself

T09 and T10/T11 in `payments.test.ts`: one ledger entry and one allocation, even under concurrent verification. `novac.test.ts`: the order stays unpaid while Novac says pending, and a forged "successful" webhook cannot pay it. `tests/unit/milestones.test.ts`: the student's screen never shows "paid" before the server verified it

**Checked by** at least 6 passing tests: [`tests/integration/payments.test.ts`](../tests/integration/payments.test.ts) with titles matching `/never marks paid without provider success|^T10/T11:/`; [`tests/integration/novac.test.ts`](../tests/integration/novac.test.ts) with titles matching `/stays unpaid while Novac says pending|forged 'successful' webhook|documented address triggers verification/`; [`tests/unit/milestones.test.ts`](../tests/unit/milestones.test.ts) with titles matching `/never shows payment confirmed before the server verified it/`.

Code: [`src/modules/payments/verify.ts`](../src/modules/payments/verify.ts), [`src/modules/payments/novac-provider.ts`](../src/modules/payments/novac-provider.ts), [`src/modules/payments/webhook.ts`](../src/modules/payments/webhook.ts).

### Wrong money is never posted silently: wrong amount, wrong merchant, foreign or reversed payments open a case

T12 (wrong amount), T12b (another merchant's account) and T17 (two payments for one order) each open a case with no silent credit. `novac.test.ts`: a success without Cadenro's nonce, a live-mode success seen by a test deployment, a reversal after verification and an unknown reference are each quarantined or ignored

**Checked by** at least 8 passing tests: [`tests/integration/payments.test.ts`](../tests/integration/payments.test.ts) with titles matching `/^T12:|^T12b:|^T17:/`; [`tests/integration/novac.test.ts`](../tests/integration/novac.test.ts) with titles matching `/lacks our nonce|live-domain success|amount mismatch|reversal reported after verification|never issued/`.

Code: [`src/modules/payments/verify.ts`](../src/modules/payments/verify.ts), [`src/modules/payments/webhook.ts`](../src/modules/payments/webhook.ts).

### A lost provider response or a checkout pressed in several tabs at once never leads to a second charge

T13 in `payments.test.ts`; in `novac.test.ts` the retry asks Novac about the same reference before ever creating a new one. T13b: three simultaneous checkouts for one order (same key and different keys) wait for the first create and all get the same checkout address, with one payment attempt

**Checked by** at least 3 passing tests: [`tests/integration/payments.test.ts`](../tests/integration/payments.test.ts) with titles matching `/^T13:|^T13b:/`; [`tests/integration/novac.test.ts`](../tests/integration/novac.test.ts) with titles matching `/lost create response/`.

Code: [`src/modules/payments/checkout.ts`](../src/modules/payments/checkout.ts).

### A paid order is never dropped: late payments, expiry races, stale failures and outages keep it paid

T14a (paid after the hold expired, room left: the place is taken back once), T14b (window now full: a paid-unallocated case, never sold twice), T15 (expiry racing verification), T16 (a stale failure after success changes nothing), T33 (provider outage: new checkout pauses, existing orders untouched)

**Checked by** at least 5 passing tests: [`tests/integration/payments.test.ts`](../tests/integration/payments.test.ts) with titles matching `/^T14a:|^T14b:|^T15:|^T16:|^T33:/`.

Code: [`src/modules/payments/verify.ts`](../src/modules/payments/verify.ts), [`src/modules/reservations/index.ts`](../src/modules/reservations/index.ts).

### The kitchen can only cook paid orders, and only in order: preparing, then ready

T18 in `fulfilment.test.ts`; `schema.test.ts`: PostgreSQL refuses an order marked preparing without a verified payment and an allocation

**Checked by** at least 2 passing tests: [`tests/integration/fulfilment.test.ts`](../tests/integration/fulfilment.test.ts) with titles matching `/^T18:/`; [`tests/integration/schema.test.ts`](../tests/integration/schema.test.ts) with titles matching `/preparing without verified payment/`.

Code: [`src/modules/fulfilment/index.ts`](../src/modules/fulfilment/index.ts), [`db/migrations/0001_core.sql`](../db/migrations/0001_core.sql).

### A pickup code works once, only at the right kitchen, and cannot be guessed or replayed

T19 (wrong kitchen refused), T20 (two simultaneous scans: one handover; a replay returns the same result), T21 (rotated, tampered and expired codes refused; guessing is rate limited), T38 (a no-show stays paid and cannot be collected)

**Checked by** at least 4 passing tests: [`tests/integration/fulfilment.test.ts`](../tests/integration/fulfilment.test.ts) with titles matching `/^T19:|^T20:|^T21:|^T38:/`.

Code: [`src/modules/fulfilment/tokens.ts`](../src/modules/fulfilment/tokens.ts), [`src/modules/fulfilment/index.ts`](../src/modules/fulfilment/index.ts).

### One kitchen's staff cannot read or change another kitchen's menu, windows or orders

`catalog.test.ts` cross-tenant tests; T19

**Checked by** at least 4 passing tests: [`tests/integration/catalog.test.ts`](../tests/integration/catalog.test.ts) with titles matching `/another vendor|vendor A cannot touch vendor B|non-managers are refused/`; [`tests/integration/fulfilment.test.ts`](../tests/integration/fulfilment.test.ts) with titles matching `/^T19:/`.

Code: [`src/lib/auth.ts`](../src/lib/auth.ts), [`src/modules/catalog`](../src/modules/catalog).

### The cooking plan is deterministic and states the exact shortfall instead of hiding it

`tests/unit/planner.test.ts`: T24 (24 portions due 12:15 → two 12-portion batches finishing by 12:10), T25 (at 11:50 only one batch fits: exactly 12 portions flagged short), the same snapshot always gives the same plan and hash, started work is never re-planned

**Checked by** at least 12 passing tests: [`tests/unit/planner.test.ts`](../tests/unit/planner.test.ts) with titles matching `/./`.

Code: [`src/modules/planning/planner.ts`](../src/modules/planning/planner.ts).

### An event booking counts only after its payment is verified, and only the latest quotation can be accepted

`tests/integration/events.test.ts` (10): a revised quotation replaces the old one; accepting holds the kitchen's time through the planner (an event that cannot be cooked in time is refused, with the reason); two organisers racing for the same kitchen time, exactly one gets it; the booking confirms only through the ordinary verified checkout, then goes through the planner, kitchen board and single-use pickup code; a late payment is allocated only if the event still fits, otherwise it opens a case; nobody else can read or act on an enquiry

**Checked by** at least 10 passing tests: [`tests/integration/events.test.ts`](../tests/integration/events.test.ts) with titles matching `/./`.

Code: [`src/modules/events/index.ts`](../src/modules/events/index.ts), [`src/modules/events/capacity.ts`](../src/modules/events/capacity.ts), [`db/migrations/0006_events.sql`](../db/migrations/0006_events.sql).

### Sample data refreshes for the coming days without deleting or changing any order

`tests/integration/demo-refresh.test.ts` (3): days later it adds the missing pickup days and the 24-portion planner fixture, every existing order is unchanged, a second run does nothing, and concurrent runs add the fixture once

**Checked by** at least 3 passing tests: [`tests/integration/demo-refresh.test.ts`](../tests/integration/demo-refresh.test.ts) with titles matching `/./`.

Code: [`scripts/demo-refresh.ts`](../scripts/demo-refresh.ts).

### Only a student who collected an order can review it, once

`tests/integration/reviews.test.ts`: not before collection, not someone else's order, not twice; the public list shows first names only

**Checked by** at least 2 passing tests: [`tests/integration/reviews.test.ts`](../tests/integration/reviews.test.ts) with titles matching `/./`.

Code: [`db/migrations/0005_order_reviews.sql`](../db/migrations/0005_order_reviews.sql).

### A wrong configuration refuses to start: no simulated payments with real data, no live money without opt-in

T37 in `tests/unit/config.test.ts`: no simulated payments with real data; no live money without pilot data, live keys and an explicit opt-in; no test key in live mode or the reverse

**Checked by** at least 11 passing tests: [`tests/unit/config.test.ts`](../tests/unit/config.test.ts) with titles matching `/./`.

Code: [`src/lib/config.ts`](../src/lib/config.ts).

### Kitchen notifications are delivered once, even when a handler crashes and retries

T30 in `fulfilment.test.ts`: the outbox retries without duplicating; `vendor-notifications.test.ts`: the kitchen's notification bell

**Checked by** at least 2 passing tests: [`tests/integration/fulfilment.test.ts`](../tests/integration/fulfilment.test.ts) with titles matching `/^T30:/`; [`tests/integration/vendor-notifications.test.ts`](../tests/integration/vendor-notifications.test.ts) with titles matching `/./`.

Code: [`src/modules/jobs/index.ts`](../src/modules/jobs/index.ts), [`src/modules/notifications/index.ts`](../src/modules/notifications/index.ts).

### The audit log is append-only

`schema.test.ts`: PostgreSQL refuses any update or delete

**Checked by** at least 1 passing test: [`tests/integration/schema.test.ts`](../tests/integration/schema.test.ts) with titles matching `/audit logs append-only/`.

Code: [`db/migrations/0001_core.sql`](../db/migrations/0001_core.sql).

### The public description matches the code: every file and test it cites exists, the documents and public routes built from it are current, and its structured data claims no ratings, prices or user numbers

`tests/unit/project-docs.test.ts` checks `PROJECT_MANIFEST.json` against its schema, that every file it names exists, that each claim's tests are still there with matching titles, that the generated documents are current and that every relative Markdown link in the repository resolves. `tests/unit/project-routes.test.ts` checks that /project.json, /llms.txt and /llms-full.txt serve exactly that, and that the planner example on /project still says what the manifest says. `tests/unit/discoverability.test.ts` checks the Schema.org data, the sitemap and robots.txt

**Checked by** at least 17 passing tests: [`tests/unit/project-docs.test.ts`](../tests/unit/project-docs.test.ts) with titles matching `/./`; [`tests/unit/project-routes.test.ts`](../tests/unit/project-routes.test.ts) with titles matching `/./`; [`tests/unit/discoverability.test.ts`](../tests/unit/discoverability.test.ts) with titles matching `/./`.

Code: [`PROJECT_MANIFEST.json`](../PROJECT_MANIFEST.json), [`src/lib/project/manifest.ts`](../src/lib/project/manifest.ts), [`src/lib/project/render.ts`](../src/lib/project/render.ts), [`scripts/docs-generate.ts`](../scripts/docs-generate.ts), [`src/lib/project/structured-data.ts`](../src/lib/project/structured-data.ts), [`src/app/sitemap.ts`](../src/app/sitemap.ts), [`src/app/robots.ts`](../src/app/robots.ts), [`src/lib/project/scenario.ts`](../src/lib/project/scenario.ts).

### Novac test payments work end to end on the live app

After each deploy, `npm run e2e:smoke` is run against https://cadenro.vercel.app: a fresh payment with Novac's documented test card is verified, cooked, collected once and written to the ledger, and a second checkout left unpaid must stay unpaid. (Before 12 December the run entered no card, so its references are not payment evidence.) Each run's reference is in `docs/test-report.md`; the evidence and the integration contract are in `docs/NOVAC_INTEGRATION.md`

Code: [`scripts/e2e-smoke.ts`](../scripts/e2e-smoke.ts), [`docs/test-report.md`](test-report.md), [`docs/NOVAC_INTEGRATION.md`](NOVAC_INTEGRATION.md).

## How payments work

**Provider:** Novac. **Mode:** novac_sandbox: Novac's test environment with documented test cards. No real money moves.. **Provider documentation:** Novac developer documentation at developer.novacpayment.com, read 10 to 11 December 2026.

### Novac operations used

| Operation | Call | Key | Used for |
|---|---|---|---|
| Initiate hosted checkout | `POST /api/v1/initiate` | public | Creates a hosted checkout under Cadenro's unique merchant reference and returns the payment page address. |
| Verify a checkout | `GET /api/v1/checkout/{transactionReference}/verify` | secret | Cadenro's only source of truth for whether an order is paid. |

### Lifecycle

1. Hold: portions and pickup place reserved for 10 minutes; no money yet.
2. Initiate: a payment attempt with a unique reference, then the Novac call, made outside any database transaction with an 8-second timeout. A timeout is recorded as uncertain and the same reference is verified before any new checkout is created.
3. Pay: on Novac's hosted page. Cadenro never sees card data and only redirects to novacpayment.com addresses.
4. Verify: the return page, the webhook and the background poller all lead to the same server-side verify call.
5. Settle in one transaction: classify the payment, write one ledger entry, convert the hold once or open a case, write the audit trail and the outbox events.

### When an order counts as paid

- Status successful and a payment channel named (a successful answer with no channel is treated as pending)
- Amount equal to the order total, converted exactly between kobo and naira
- Currency NGN
- Environment (test or live) matching the deployment's mode
- The per-attempt HMAC nonce sent at initiation returned in the checkout metadata

### Reconciliation

- Every received payment is a ledger entry classified PRIMARY, EXCESS or UNMATCHED; refunds are separate entries. The ledger and the audit log are append-only in the database.
- The ledger row carries the Novac reference and the payment mode, and the kitchen can export it as CSV.
- Pending attempts are re-verified with exponential backoff starting five minutes after creation; attempts stuck for 48 hours open a case.

### When something goes wrong

| Situation | What Cadenro does |
|---|---|
| Novac still says pending when the student returns | The order stays unpaid and the poller keeps asking. |
| A successful webhook arrives | It only triggers Cadenro's own verify; Novac webhooks are unsigned. |
| The amount paid differs from the amount owed | Recorded as unmatched money with a case; the order stays unpaid. |
| A success without Cadenro's nonce, or from the wrong environment | Quarantined with a case; never credited to a kitchen. |
| Two successful payments for one order | Both recorded, one allocation, one excess-payment case. |
| Paid after the hold expired | The place is taken back once if there is room; otherwise a paid-unallocated case. Never sold twice. |
| Novac's create response is lost | The attempt is uncertain; the retry verifies the same reference first. No second charge. |
| Checkout pressed in two tabs at once | The second request waits for the first create and gets the same address; one attempt. |
| Novac is down | New checkout pauses with a reason; existing orders and attempts are untouched. |
| A payment is reversed after verification | A case is opened and nothing changes silently. |

### Before real money

- PAYMENT_MODE=novac_live is refused at boot unless DATA_MODE=pilot, live keys are set and ENABLE_LIVE_CHECKOUT=true
- A test key in live mode, a live key in test mode, or swapped or identical keys stop the app at boot
- Merchant authorisation from Novac is still needed and has not been obtained

**Split payments.** Evaluated, not enabled. Novac's split payment could pay each kitchen's share to its own bank account at the moment of payment, but it needs onboarded kitchens with real accounts, the merchant owner's authorisation and a tested path for refunds and reversals. The single merchant account with a per-kitchen ledger keeps that option open.

The calls, the redacted sandbox evidence and the audit against Novac's documentation: [docs/NOVAC_INTEGRATION.md](NOVAC_INTEGRATION.md).

## Engineering

### Concurrency

- A hold takes its locks in one fixed order: an advisory lock on the idempotency key, then the service day, the pickup slot and the portion budgets ordered by id. Counter updates are guarded, and database checks refuse any counter above its total or below zero.
- Unique indexes make duplicates impossible rather than unlikely: one PRIMARY payment per order, one merchant reference per provider and mode, one held reservation per order, one active pickup code per order, one successful collection per order, deduplicated webhook events, ledger entries and notifications.
- Idempotency keys make retried holds, checkouts, event acceptances and redemptions return the first result.
- Transactions retry serialization failures and deadlocks with backoff; provider calls never run inside a database transaction.

### Data integrity

- Money is stored as integer kobo (BIGINT); order totals and line totals are checked by the database.
- Every state is a text column with a CHECK constraint; payment, allocation, fulfilment and refund are four separate columns, so being paid and being cooked are never the same fact.
- A database check refuses fulfilment progress unless payment is VERIFIED and allocation is ALLOCATED.
- The ledger, the audit log and the order status history are append-only, enforced by triggers.
- Times are stored in UTC and shown in West Africa Time.

### Accounts and roles

- Email and password accounts: scrypt password hashing; sessions are 32 random bytes in an HTTP-only, SameSite=Lax cookie (Secure in production), stored only as a SHA-256 hash, for 14 days.
- Roles: students; kitchen OWNER, MANAGER, KITCHEN and PICKUP memberships; platform SUPPORT and ADMIN. Authorisation is checked in the server modules on every read and write, and the workspace layouts gate pages.
- Mutating API routes check the request's origin; sign-in redirects only to local paths.
- Rate limits per IP and per account are kept in the database for sign-in, sign-up, holds, checkout, verification, code reads, scans, redemptions, events and reviews.
- Continue with Google is switched on for cadenro.vercel.app since 15 December 2026, when the account owner created the OAuth client and signed in with Google on the production domain. The flow is also unit-tested with a stubbed token endpoint.

### Errors and failure

- Unsafe configuration stops the app at boot (for example simulated payments with real data, or a test key in live mode).
- API errors use one envelope with a stable code; unexpected errors return a request id and are logged.
- Provider outages and uncertain responses keep the hold, tell the student plainly and are retried safely.
- The outbox retries failed handlers with exponential backoff and parks an event after 8 attempts; the payment poller backs off and stops after 7 days.
- Route-level error and not-found pages are in place.

### Background work

Hold expiry, payment polling, outbox dispatch and no-show flagging run from a Vercel cron once a day, from live traffic at most every 20 seconds per instance, from the admin page, or from any scheduler calling the authenticated jobs endpoint. Correctness does not depend on them: expiry and redemption are decided inside transactions against the database clock.

### Stack

| Layer | Choice | Why |
|---|---|---|
| Application | Next.js 16 App Router, React 19, TypeScript in strict mode | One deployable for the student, kitchen and admin workspaces, the API and the public site; server components keep secrets and business logic on the server. |
| Database | PostgreSQL through pg, with hand-written SQL migrations | The money and capacity rules live in constraints, row locks and unique indexes the database enforces, which an ORM would hide. |
| Validation | Zod | Every request and every provider response is parsed against a schema; unknown provider statuses count as not paid. |
| Styling | Tailwind CSS 4 | One design system across the public site and the three workspaces. |
| Testing | Vitest with embedded-postgres | Integration tests run against a real, disposable PostgreSQL without Docker, so races are tested on the real database. |
| Hosting | Vercel with Neon PostgreSQL | A public URL for judges and testers, with migrations and the sample-data refresh run on each deploy. |
| Payments | Novac hosted checkout and verify API | The challenge's payment API; hosted checkout keeps card data off Cadenro entirely. |

### Decisions

| Decision | Reason | Recorded in |
|---|---|---|
| The kitchen plans only from verified, allocated orders | Planning from unpaid holds would cook for people who never pay; holds stay visible as a separate figure. | docs/DECISIONS.md |
| A deterministic planner instead of a forecasting model | There is no measured demand data yet, and a kitchen has to trust and understand the plan. Forecasting waits for measured production logs and will be labelled separately from paid demand. | docs/DECISIONS.md |
| Webhooks are hints, never evidence | Novac's webhooks are unsigned; the only documented signal is a source address. | docs/NOVAC_INTEGRATION.md |
| A successful verify answer must name a payment channel | Novac's test environment marks a checked, unpaid checkout successful with no channel; found in our QA audit and fixed on 12 December 2026. | docs/NOVAC_INTEGRATION.md |
| Refunds are recorded by support, not executed through the API | Novac's documentation warns the refund response does not confirm the customer was refunded for hosted-card payments. | docs/NOVAC_INTEGRATION.md |
| One merchant account with a per-kitchen ledger; split payments not enabled | Automated payouts need onboarded kitchens, owner authorisation and a tested refund path first. | docs/NOVAC_INTEGRATION.md |
| In-app notifications with polling | Works on serverless hosting without a socket server; email, SMS and push come later. | docs/KNOWN_LIMITATIONS.md |

## Check it yourself

### On the live app

1. Open https://cadenro.vercel.app and press Browse meals. Pick a kitchen and add a dish.
2. Open the cart and choose a pickup time; only times with room are offered. Sign in with a test account listed on the sign-in page.
3. Go to checkout. You land on Novac's hosted test checkout; pay with Novac's documented success test card.
4. Back on Cadenro, the order says the payment is being confirmed until Cadenro has asked Novac, then turns paid.
5. In a second browser, sign in as the kitchen owner (owner@demo.cadenro.test). The order is in the paid figures and in the cooking plan. Start preparing, then mark ready.
6. The student sees Ready with a pickup code. On the kitchen's Pickup desk, enter the code and confirm the handover. Enter it again: it is refused as already collected.

### On your machine

1. Node 22 or later. npm install, then npm run judge: typecheck, lint and every test, offline and without credentials (integration tests start their own PostgreSQL).
2. To run the app: copy .env.example to .env, npm run db:start, npm run db:migrate and npm run db:seed, then npm run dev. Without Novac keys use PAYMENT_MODE=mock, a clearly labelled simulator that is not evidence of the Novac integration.

| Command | What it does |
|---|---|
| `npm run judge` | Typecheck, lint, every test, then each claim with ✓ only if its tests ran and passed |
| `npm run test:all` | Unit and integration tests (integration on a disposable real PostgreSQL) |
| `npm run e2e:smoke` | The whole student → kitchen → pickup journey over HTTP against APP_URL; in Novac test mode it makes a test payment |
| `npm run novac:check` | One checkout and verification against Novac's test environment |
| `npm run docs:generate` | Rebuild PROJECT.md, the focused documents, the README claims table and llms.txt from PROJECT_MANIFEST.json |
| `npm run docs:check` | Check that those documents are current and that every file and test the manifest names still exists and matches |
