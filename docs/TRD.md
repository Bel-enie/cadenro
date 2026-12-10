# DEMANOVA — Technical Requirements Document (TRD)

**Version:** 1.0 | **Date:** 10 December 2026 | **Team:** Outlier  
**Companion:** `PRD.md`, `AGENTS.md`, `RESEARCH.md`  
**Status:** Proposed implementation contract. Provider integration details are a verified-documentation gate, not assumptions.

## 1. Engineering objective and constraints

Implement an end-to-end demand-to-fulfilment application for OAU food vendors. Use a modular monolith and a relational source of truth. Payment verification, reservation conversion, physical handover and auditability are more important than breadth. The architecture must support deployment by three builders within the December 2026 jam period.

**P0 invariants:**

- Only independently verified Novac success for the intended merchant, reference, amount and NGN currency can establish a paid order in provider mode. Mocks remain isolated and explicitly labelled.
- Every paid attempt is recorded, including late, unmatched, duplicate and excess payments. Money received is distinct from capacity allocation and fulfilment.
- Portion inventory and pickup capacity are never overcommitted by platform transactions; paid commitments are not automatically released because an order is late.
- Each reservation converts/releases at most once; each collection token is redeemed at most once; every successful redemption corresponds to a ready allocated paid order and an authorized vendor staff actor.
- Payment events can be delivered repeatedly, delayed or reordered without duplicate business effects. Database transaction boundaries enforce atomicity; exactly-once delivery is not assumed.
- No student can access another student's order; no merchant can access another merchant's private data. Privileged operations are authorized server-side and audited.
- Every chart and forecast identifies data mode/provenance. Confirmed paid demand and inferred incremental demand remain separate.

## 2. Architecture and stack

Proposed default; if a repo already exists, inspect it and preserve working equivalents. Pin compatible versions in lockfile; no blind upgrades.

| Layer | Default | Decision rationale |
|---|---|---|
| Web | Next.js App Router + TypeScript strict mode | One deployable app, public + protected layouts |
| UI | Tailwind CSS, shadcn/ui, Lucide, Recharts | Original component system, charts and accessible primitives |
| Animation | CSS / Motion where useful | Keep initial bundle small and respect reduced motion |
| Auth | Supabase Auth, server-validated sessions | Managed email/OTP or password auth; no custom credential handling |
| Database | Supabase PostgreSQL, Prisma or typed SQL | Transactions, relational constraints and reporting |
| Critical concurrency | Explicit PostgreSQL row locks / atomic conditional updates through a single server transaction | No read-then-write races or client-side capacity counters |
| Realtime | P0 polling on visible order/queue pages; P1 scoped Supabase Realtime | Reliable fallback; no globally broadcast PII |
| Jobs | Persistent outbox + scheduled worker (Inngest or supported scheduled runner) | Durable retries, reconciliation and cleanup; no in-memory timers |
| Intelligence | TypeScript pure functions in same codebase | No extra service for P0; testable deterministic algorithms |
| AI | Gemini server SDK with structured output, optional | Read-only grounded explanation and menu drafts |
| Storage | Supabase Storage | Scoped image uploads; private evidence storage |
| Payment | `PaymentProvider` adapter, real Novac + isolated mock | External contract verified before implementation |
| Deployment | Vercel + Supabase, environment-specific projects | Preview/test/prod isolation |
| QA | Vitest, Playwright, real PostgreSQL integration tests | Unit, concurrency, auth and end-to-end coverage |
| Observability | Structured logs, optional Sentry | Redacted trace IDs, operational alerts |

No Python microservice, Redis, separate NestJS service or Kubernetes in P0 unless an existing working implementation makes them necessary. No reliance on an unverified free-tier quota, cron frequency or runtime duration: check provider limits at setup and choose a supported scheduler. Correctness does not depend on background cleanup executing at an exact second.

```mermaid
flowchart TD
  S[Student PWA] --> A[Next.js server / API]
  V[Vendor workspace] --> A
  O[Admin support console] --> A
  A --> Auth[Supabase Auth]
  A --> D[(PostgreSQL)]
  A --> P[Novac adapter]
  P --> N[Novac]
  N -->|Documented webhook if available| W[Webhook ingress]
  W --> D
  J[Durable jobs / reconciliation] --> P
  J --> D
  A --> I[Deterministic planner / forecast]
  I --> D
  A --> G[Optional Gemini read-only tools]
  D --> E[Outbox / notifications]
  E --> S
  E --> V
```

Provider interactions must not occur inside a long-running database lock/transaction. Transactionally commit domain state and outbox events; perform external network calls outside the transaction; then apply verified results in new transactions.

## 3. Repository and implementation layout

Use this structure if starting fresh. Adapt to existing conventions rather than duplicate code.

```text
app/
  (marketing)/             # home, vendor info, help, terms
  (auth)/                  # sign-in, auth callback
  app/                     # student layout and routes
  vendor/                  # merchant layout and routes
  admin/                   # restricted support routes
  api/v1/                  # validated route handlers
components/
  ui/                      # shared primitives
  marketing/               # actual product previews
  student/ vendor/ charts/
lib/
  auth/                    # session, permissions, tenant scopes
  db/                      # server client, transaction helpers
  config/                  # typed env + mode validation
  money/                   # minor-unit operations
  time/                    # UTC and Africa/Lagos conversion
  validation/              # Zod request/response schemas
  observability/
modules/
  catalog/ reservations/ orders/ payments/ fulfilment/
  planning/ forecasting/ inventory/ analytics/ notifications/
  reconciliation/ support/ ai/
  payments/providers/      # contract, novac, mock
jobs/                      # outbox dispatch, expiry, verify, planner refresh
prisma/                    # schema, migrations, seeds (or SQL migrations)
public/                    # original/approved assets
scripts/                   # seed, pilot export, demo reset, health checks
tests/
  unit/ integration/ e2e/ fixtures/
docs/
  PRD.md TRD.md RESEARCH.md DECISIONS.md
  novac-contract.md        # verified provider details; never credentials
  pilot-evidence.md        # consented/redacted evidence and metrics
AGENTS.md
README.md
.env.example
```

Module layers: route validates session/input → service enforces authorization and domain rules → repository applies transaction → response maps safe DTO. Keep shared business state transitions in services; do not implement different versions in pages, webhook handlers or workers. Use server-only modules for credentials and privileged DB access.

## 4. Environment configuration and operating modes

Proposed local variable names, not Novac's actual API schema.

```dotenv
APP_URL=http://localhost:3000
APP_ENV=development
DATA_MODE=demo
PAYMENT_MODE=mock
DATABASE_URL=
DIRECT_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NOVAC_API_BASE_URL=
NOVAC_API_KEY=
NOVAC_WEBHOOK_SECRET=
PICKUP_SIGNING_SECRET=
JOB_AUTH_SECRET=
GEMINI_API_KEY=
ENABLE_AI=false
ENABLE_FORECAST=false
ENABLE_LIVE_CHECKOUT=false
```

- `DATA_MODE`: demo or pilot. `PAYMENT_MODE`: mock, novac_sandbox or novac_live. Production real orders require pilot mode and explicitly enabled live checkout; sandbox can operate in isolated test tenant. Demo mock requires isolated demo database/project or enforced environment separation; never share financial records with pilot.
- `NOVAC_*` variables are app-side placeholders; determine actual auth mechanism and webhook signing fields from docs. Remove unused fields rather than invent required values.
- Boot-time validation: fail closed for invalid combinations, missing required secrets, unknown provider origins and insecure production callback URLs. No public secret env prefixes. Restrict allowed provider return URLs and outbound destinations.
- Gitignore real env files. `.env.example` contains names only. Never print tokens, credentials or full webhook payloads to logs. Use provider dashboard secrets manager and rotate exposed keys.
- Configure separate DB/auth/storage projects for development/demo and real pilot, with tenant isolation inside each. Never run demo seed/reset in pilot/live mode.

## 5. Domain model / schema contract

All IDs UUID unless noted. Monetary values integer kobo (BIGINT in DB, decimal string over JSON, use safe `bigint` arithmetic server-side). Quantity is positive integer portions; timestamps `timestamptz` stored UTC; display WAT and service dates calculated in `Africa/Lagos`. `created_at`, `updated_at` where applicable. Financial and audit records are append-oriented; soft-delete catalog entries rather than erasing order history.

### 5.1 Identity and catalog

| Table | Key fields / relations / constraints |
|---|---|
| `profiles` | `id` references auth user, display_name, contact (minimal), status |
| `vendors` | id, slug unique, name, public location, timezone, active, approved_at, payment_account_ref (restricted), policy_version |
| `vendor_memberships` | vendor_id + user_id unique, role OWNER/MANAGER/KITCHEN/PICKUP, status; scoped privileges |
| `platform_roles` | user_id, role SUPPORT/ADMIN, granted_by; server-managed only |
| `vendor_hours` | vendor_id, day_of_week, open_local, close_local; service exceptions in separate rows |
| `menu_items` | vendor_id, name, description, image_path, price_kobo >=0 (paid items >0), active, version, prep_minutes, batch_capacity, station_id, packing_minutes; server validation |
| `menu_options` | item_id, name, price_delta_kobo, active; immutable snapshot at checkout; P0 may omit variants |
| `service_days` | vendor_id, local_date, status, unique(vendor_id, local_date), service_event flag |
| `portion_budgets` | service_day_id, menu_item_id unique, total_portions, held_portions, allocated_portions; CHECK all >=0 and held+allocated <= total |
| `pickup_slots` | service_day_id, start_at, end_at, total_units, held_units, allocated_units, active, unique(vendor/day slot via service_day), CHECK end>start and held+allocated<=total |
| `kitchen_stations` | vendor_id, name, active, max_parallel (P0 model each lane as separate station resource) |
| `station_availability` | station_id, service_day_id, starts_at, ends_at, type AVAILABLE/BLOCKED; validate overlaps |

P0 pickup unit = one meal portion. Orders with quantities `q` consume `q` units in the pickup window and per-item portion budgets. If actual staff capacity is measured in orders rather than portions, record decision and use consistent separate counters; do not silently switch units. Portion budget is daily committed sales capacity, not cooked food count. Allocated counters remain consumed after collection. Releasing a cancelled commitment requires explicit eligibility (not prepared/consumed or budget adjusted based on physical inventory). No overselling physical stock by releasing prepared/cooked items blindly.

### 5.2 Order, reservation and payment tables

| Table | Key fields / relations / constraints |
|---|---|
| `orders` | student_id, vendor_id, service_day_id, slot_id, public_reference unique, currency NGN, subtotal_kobo, fee_kobo, total_kobo, payment_state, allocation_state, fulfillment_state, refund_state, promised_start/end, policy_version, version, data_mode |
| `order_items` | order_id, item_id, immutable name/options/price/prep snapshots, quantity, line_total_kobo; CHECK quantity >0; price snapshots retained |
| `reservations` | order_id, slot_id, expires_at, state HELD/CONVERTED/RELEASED, release_reason; at most one active hold/order via partial unique index |
| `reservation_items` | reservation_id, portion_budget_id, quantity >0; unique pair |
| `payment_attempts` | order_id, provider, mode, merchant_reference unique per mode/provider, provider_txn_ref nullable unique per provider/mode when nonnull, expected_amount, currency, verified_amount, verified_at, status, checkout_url safe nullable, provider_status sanitized |
| `payment_events` | provider, mode, provider_event_id or canonical dedupe key, payload_hash, received_at, processing_state, redacted metadata; unique(provider,mode,dedupe_key) |
| `financial_entries` | immutable entry_type PAYMENT_RECEIVED/REFUND_CONFIRMED/ADJUSTMENT, payment_attempt_id, refund_id nullable, amount_kobo positive, currency, external_ref, dedupe_key unique, recorded_at; adjustment restricted audited |
| `refund_cases` | order_id, payment_attempt_id, requested_amount, approved_amount, provider_ref unique when present, reason, state, evidence_ref, actor, timestamps; aggregate confirmed refunds <= received |
| `allocation_exceptions` | order_id, payment_attempt_id, reason, state OPEN/RESOLVING/RESOLVED, proposed_slot, resolution_type, actors, consent_at |
| `idempotency_keys` | actor_scope, operation, key, request_hash, stored result or pending state, expires_at; unique(scope,operation,key) |

Use transaction checks and composite foreign keys or constrained SQL to ensure order, service day, slot, menu item, reservation and membership share the same vendor. Never trust posted `vendorId`/amount. An order may have more than one attempted or verified payment; at most one successful amount is assigned as the primary obligation. An excess or unmatched payment creates a separate reconciliation case. Distinguish money received from sales fulfilled.

### 5.3 Fulfilment, planning, evidence

| Table | Key fields / relations / constraints |
|---|---|
| `order_status_events` | order_id, domain, from_state, to_state, actor_type/id, reason, correlation_id, recorded_at |
| `collection_tokens` | random token id, order_id, issued_at, expires_at, revoked_at, redeemed_at, redeemed_by, key_version, manual_code_hash nullable (unique within lookup scope); only one active token/order; enforce via lifecycle transaction |
| `collection_events` | order_id, token_id, staff_id, result, recorded_at; partial unique successful handover/order; failed attempts rate limited |
| `arrival_events` | order_id, recorded_at, recorded_by, provenance STAFF/SELF_REPORTED; distinguish measured and proxy |
| `production_plans` | vendor_id, service_day_id, input_hash, generated_at, version, algorithm_version, status DRAFT/APPROVED/SUPERSEDED, explanation JSON |
| `production_batches` | plan_id, menu_item_id, station_id, quantity, start_at, end_at, status, approval metadata |
| `batch_order_allocations` | batch_id, order_item_id, quantity; enforce total <= open demand across active plan |
| `production_logs` | service_day_id, item_id, prepared_qty, walkin_sold_qty, spoiled_qty, leftover_qty, count_quality, recorded_at/actor |
| `forecasts` | vendor/day/item/slot, estimate_additional, lower/upper nullable, methodology, history_count, quality flags, as_of, model_version, source_mode |
| `ingredients`, `recipes`, `stock_movements` | P1: vendor-scoped units, recipe quantity in canonical units, immutable additions/consumptions/waste; no negative projected stock without explicit exception |
| `notifications` | recipient_id, type, order_id, safe payload, read_at, dedupe_key unique |
| `support_cases` | order_id nullable, vendor_id, type, severity, state, assigned_actor, resolution, timestamps |
| `audit_logs` | actor, tenant scope, action, object_type/id, redacted metadata, correlation_id, recorded_at; no ordinary update/delete permission |
| `outbox_events` | event_id unique, aggregate id, type, aggregate_version, payload minimal, state, attempts, available_at, lease_until, processed_at |
| `pilot_feedback` | consent record, optional rating/text, linked order nullable, anonymous export; restricted |

Indexes: orders(student_id,created_at DESC), orders(vendor_id,service_day_id,fulfillment_state), payment_attempts(status,created_at), reservations(state,expires_at), pickup_slots(service_day_id,start_at), menu_items(vendor_id,active), outbox_events(state,available_at), support_cases(state,created_at), audit_logs(vendor_id,recorded_at). Do not duplicate indexes already generated by constraints. Add migrations for RLS, CHECKs, partial uniqueness and foreign keys that ORM cannot express. Use real PostgreSQL tests, not SQLite, for concurrency.

## 6. State machines and invariants

Keep financial, capacity, kitchen and refund states distinct. Do not implement a single overloaded `status` string. Suggested enums (names may adapt, semantics must hold):

```text
Payment attempt: CREATED -> CHECKOUT_PENDING -> VERIFIED | FAILED | EXPIRED | UNKNOWN
                  UNKNOWN / FAILED / EXPIRED -> VERIFIED (only later authoritative success)
Order payment:   UNPAID -> PENDING -> VERIFIED; VERIFIED cannot downgrade from stale failure
Allocation:      NONE -> HELD -> ALLOCATED | RELEASED
                  RELEASED -> ALLOCATED (late success if atomic reacquisition)
                  RELEASED -> EXCEPTION (paid but no capacity)
                  EXCEPTION -> ALLOCATED | RESOLVED (approved rebook/refund resolution)
Fulfilment:      NOT_STARTED -> PREPARING -> READY -> COLLECTED
                  NOT_STARTED/PREPARING/READY -> EXCEPTION (authorized reason)
                  READY -> NO_SHOW (after grace, explicit staff action/job)
                  EXCEPTION -> NOT_STARTED/PREPARING/READY (authorized recovery)
                  eligible non-collected -> CANCELLED (approved, audited)
Refund:          NONE -> REQUESTED -> APPROVED -> PENDING -> PARTIAL | FULL | FAILED
```

State derivation: visible “Paid – awaiting preparation” = VERIFIED + ALLOCATED + NOT_STARTED; “Paid – needs resolution” = VERIFIED + EXCEPTION; “Collected” requires VERIFIED + ALLOCATED + COLLECTED; “Refunded” means confirmed refund, not vendor request. Full refund does not erase payment history; collected orders may need financial adjustments under support policy without reversing physical handover. No preparing or token issuance for paid-unallocated or unverified orders. No financial downgrade from a stale event. Provider reversals/disputes, if supported, are distinct exceptions rather than fabricated state transitions.

Transitions require expected version or state in SQL, an actor, event record and outbox insertion in one transaction. User cancellation is a request, not direct capacity release for paid orders. Refund initiation, if provider-supported, uses approved refund case and external reference; confirm using authoritative provider evidence before recording financial entry. Duplicate/excess payments remain separately traceable.

## 7. Reservations, payment and fulfilment transaction design

### 7.1 Create hold

Input: vendor, item IDs/quantities/options, selected slot, menu versions, idempotency key. Student identity from session. Never trust client subtotal.

```text
BEGIN
  enforce actor + idempotency key and request hash
  lock relevant service-day/slot/portion rows in canonical order
  recheck active merchant, current menu prices, item versions, service window,
      prep lead time, service-day capacity and pickup units
  if impossible: ROLLBACK; return 409 with safe alternative availability
  compute immutable totals in kobo; store order and line snapshots
  increment held_portions and held_units using checked updates
  create HELD reservation with expires_at = DB now + configured hold TTL
  record status event and outbox event; persist idempotent result
COMMIT
```

Canonical lock order: for existing orders, lock order first, then reservation, then service-day row, then slot rows sorted by UUID, then portion rows sorted by UUID, then token/payment rows where relevant. New order creation has no existing order lock; do not acquire unrelated order locks after locking capacity rows. For rescheduling multiple slots, lock both in sorted order. All writers (vendor capacity edit, expiry, payment confirmation, refund/cancellation and rebook) use compatible order. Deadlocks/serialization errors get bounded retry with jitter outside transaction; no duplicate external checkout call.

Expired holds can temporarily reduce displayed capacity until cleanup; the hold path may trigger a safe expiry cleanup separately before retry, but never treats expired holds as free while counters still include them. Expiry jobs use DB clock and state check. Avoid deadlock by processing expired orders in their own transactions. Capacity cannot be lowered below held+allocated.

### 7.2 External checkout

1. Auth student and immutable order; ensure held and within checkout window, create or reuse a payment attempt with unique merchant reference and PENDING state in DB.
2. Call real Novac adapter outside transaction using only documented fields; use provider idempotency if supported. If network timeout makes initiation uncertain, verify/query existing reference before retrying. Do not create a second charge just because first response was lost.
3. Store validated checkout details or uncertainty. Allowlisted HTTPS provider checkout URL only. Return safe DTO to client. Provider callback is UX only; user returns to `/app/orders/[id]` pending verification.
4. Independently verify via documented provider status endpoint or other authoritative mechanism. Do not accept user screenshots or redirect alone. Verify merchant, reference, exact amount, currency, success status and mode; required fields missing -> unresolved, not paid.

### 7.3 Payment verification and allocation commit

```text
verified = provider.verify(...)  # outside lock; authoritative response
if no authoritative success: retain pending/unknown or documented failure; exit
BEGIN
  lock order, reservation and capacity rows in canonical order
  lock payment attempt; confirm provider reference and merchant binding
  dedupe provider_txn_ref + financial entry key; compare expected amount/currency
  record independently verified received money only when merchant ownership is confirmed
  if account ownership cannot be confirmed: quarantine verification evidence without merchant ledger credit
  if mismatch or primary verified payment already exists for different attempt:
      open reconciliation exception; don't allocate twice
  else:
      mark primary verified payment and preserve verified timestamp
      if reservation HELD and valid for allocation:
          convert held counters to allocated counters in same transaction
          reservation -> CONVERTED; order allocation -> ALLOCATED
      else:
          release still-held expired reservation exactly once if necessary
          attempt atomic reallocation of original slot and portion budgets,
             only if slot still valid and lead-time/capacity checks pass
          if success: allocate; else open paid-unallocated case
      emit payment_verified plus order_allocated or allocation_exception
  store status events, audit and outbox; update idempotent result
COMMIT
```

If the same attempt was already committed, return the existing result; no second ledger entry, notification, allocation or planner change. Use unique DB constraints as final defense; retry transaction if concurrent insert conflict. “Exactly once” refers to effective committed domain transitions, not message delivery. A transaction for a wrong or unconfirmed merchant account must not be credited to this vendor ledger; retain a redacted exception record and investigate. Verified amount that differs from quoted total goes to support; do not silently confirm a short/overpayment. Distinguish provider-verified payment receipt from order-level acceptance. If the provider cannot verify merchant ownership or amount via available contract, stop live integration and escalate.

### 7.4 Webhook and reconciliation

- Webhook path: `POST /api/v1/webhooks/novac` (our route, not an external provider URL). Use raw body signature and replay/time checks only as documented. If signature support is absent or unclear, treat payload as untrusted hint, rate-limit, independently query provider; never commit payment from unsigned payload alone.
- Store dedupe identity, payload hash and minimal redacted metadata; acknowledge after durable receipt using provider-documented status code/timing. Do not leak customer data. Queue verification job; a synchronous verification fallback is acceptable if provider contract allows and processing time bounded.
- Duplicate/reordered notification: idempotent state reducer, independent verification. Stable provider event id preferred; otherwise derive canonical key from documented immutable event fields; unique transaction reference and ledger keys still protect state.
- Poll pending/unknown references using bounded retry/backoff. Never assume pending means failed; maintain manual reconciliation queue after configured polling horizon. Use scheduled lookback if supported; export discrepancies between internal ledger and provider dashboard/export. Missing settlement status remains unknown.
- Provider errors: bounded timeout, no blind retry of non-idempotent external calls, circuit breaker/disable new checkout when repeated errors threaten integrity. Preserve all committed orders.

### 7.5 Expiry and rebooking

`expireHold(orderId)` locks order, hold, slot and portions; releases only if HELD and `expires_at <= now()`; decrement checked counters; mark RELEASED; audit. It does not terminate provider verification. If payment commits first, expiry sees CONVERTED and no-ops. If expiry commits first, late-payment handling reacquires or opens exception. A slot move requires student consent, approved policy, locks on old/new resources, fresh capacity and lead-time checks; release old future capacity only after new allocation succeeds. Never move a paid promise silently.

### 7.6 Preparation and collection

Kitchen staff can start only allocated verified orders. Mark ready with timestamp and actor. Collection token design:

- Generate random token row id (UUID with adequate entropy), expiry (e.g. min of configured service/grace policy and 30 minutes from issue, renewable), and key version. QR contains compact signed payload `{tokenId, exp, keyVersion}` using HMAC-SHA256, no PII, payment details or secret. Server reconstructs signed token from row; only authenticated order owner receives it; `Cache-Control: no-store`.
- Manual code may use 10–12-character HMAC-derived base32 value bound to random token id and server secret, server-only lookup via stored keyed hash with collision handling/unique index per relevant scope. Rate-limit per staff/vendor/IP and generic invalid response. Do not use a predictable order reference or 4-digit PIN as sole proof.
- Scanner requires authenticated vendor pickup permission; validate signature, expiry, DB token state and vendor ownership. Preview minimal order summary; confirm actual handover separately. On confirm, in one transaction lock order and token, require verified + allocated + ready and active unredeemed token, atomically mark token redeemed, set COLLECTED, write event and outbox. One successful redemption/order enforced by DB uniqueness. Retry same idempotency key returns previous result; different second request returns ALREADY_COLLECTED. Rotation revokes previous token; no offline acceptance in P0.
- Scanner should work with camera permissions; manual entry fallback mandatory. QR generation and scan results never include full customer contact. Staff cannot scan another vendor's order.

## 8. Novac contract — blocking verification checklist

The official marketing site (https://www.novacpayment.com/) advertises payment-related services and API integrations. Detailed external endpoints, auth scheme, checkout fields, webhook signatures, amount units, test/live behavior and refund/settlement operations were not retrieved. No guessed Novac URL, request signature, SDK name or webhook header is authorized by this spec.

Obtain official docs from organizer/provider. Write `docs/novac-contract.md` with source, version/date, supported/unsupported capabilities, exact sample requests/responses with secrets removed, verified sandbox evidence, merchant account ownership and open issues.

| Capability | Required evidence before enabling |
|---|---|
| Authentication | Actual scheme, scopes, key storage, test/live separation |
| Create payment/checkout | Exact URL/method, fields, merchant ref uniqueness, return URL rules, expiry, idempotency behavior |
| Independent verification | Exact lookup method, success/failure/pending semantics, amount units, currency, merchant/reference checks |
| Webhook | Whether available; raw signature algorithm/header, replay handling, event ID, delivery retries and acknowledgement rules |
| Refunds | Supported initiation/status endpoints or documented manual provider workflow, limits and references |
| Settlement | Confirm merchant arrangement; payout/split capabilities only if contract and authorization establish them |
| Operational limits | Rate limits, timeout/retry guidance, environment, required business/KYC permissions |

### Internal adapter contract (not Novac's external API)

```ts
type Minor = string; // validated base-10 integer kobo
interface CheckoutRequest {
  orderId: string; merchantReference: string; merchantAccountRef: string;
  amountKobo: Minor; currency: 'NGN'; returnUrl: string; expiresAt: string;
  idempotencyKey: string;
}
interface VerifiedPayment {
  providerTransactionRef: string; merchantReference: string;
  merchantAccountRef: string; amountKobo: Minor; currency: string;
  status: 'success' | 'pending' | 'failed' | 'unknown'; verifiedAt: string;
}
interface PaymentProvider {
  createCheckout(input: CheckoutRequest): Promise<{
    providerReference?: string; checkoutUrl: string; expiresAt?: string;
  }>;
  verifyPayment(input: { merchantReference: string; providerReference?: string }): Promise<VerifiedPayment>;
  parseWebhook?(input: { rawBody: Uint8Array; headers: Headers }): Promise<{
    dedupeKey: string; merchantReference?: string; trustedHint: boolean;
  }>;
  requestRefund?(input: { providerTransactionRef: string; amountKobo: Minor; reference: string }): Promise<{providerRefundRef: string; status: string}>;
  verifyRefund?(input: { providerRefundRef: string }): Promise<{status: string; amountKobo: Minor; currency: string}>;
}
```

Use adapter normalization with validated provider schemas; a failed provider response might lack fields, so represent authoritative success as a discriminated subtype and pending/unknown with optional metadata in actual code. Verify provider contract before choosing conversion (kobo vs naira); no floating point. Mock adapter simulates only local/demo behavior with explicit badges, controlled fixtures (success, pending, late, duplicate, mismatch); no fabricated “Novac” traffic. Sandbox adapter must actually call documented sandbox endpoints. Live merchant-of-record/settlement requires explicit merchant approval and provider setup; do not collect vendor funds into an unauthorized personal account.

## 9. API surface (Demanova-owned routes)

Prefix `/api/v1`. Auth checks on every protected route; derive identity and membership server-side. Zod validation, bounded pagination (default 20 max 100), ISO time, decimal minor unit string. `Idempotency-Key` required on critical mutations. `If-Match` or expectedVersion on mutable resources. Return consistent typed errors; no stack traces or raw provider responses.

```json
{"data": {"id": "uuid", "version": 1}, "meta": {"requestId": "uuid", "mode": "demo"}}
```

```json
{"error": {"code": "CAPACITY_CONFLICT", "message": "That pickup window is full.", "requestId": "uuid", "details": {"retryable": false}}}
```

| Method / path | Role | Input / behavior |
|---|---|---|
| GET `/vendors` | public | published vendors, filters, pagination |
| GET `/vendors/{slug}/menu` | public | active menu snapshots and availability, no private cost data |
| GET `/vendors/{id}/slots?date=...` | public | valid future slots, capacity display (advisory until hold) |
| POST `/orders/hold` | student | item quantities/menu versions, slot; return order id, amount, expiry, version |
| POST `/orders/{id}/checkout` | owner student | idempotent attempt creation; return checkout url/state, no user amount input |
| GET `/orders` | student | own orders, filters |
| GET `/orders/{id}` | owner or scoped staff | state domains, safe order lines, timeline, receipt if verified |
| POST `/orders/{id}/verify` | owner student / support | enqueue or rate-limited authoritative verify, return latest state; not mark paid |
| POST `/orders/{id}/cancel-request` | owner student | reason, create case, no direct paid mutation |
| POST `/orders/{id}/reschedule-consent` | owner student | proposed slot id/version, accept/reject |
| GET `/orders/{id}/collection-token` | owner student | signed QR/manual code for ready paid allocated order; no-store |
| POST `/orders/{id}/collection-token/rotate` | owner student | revoke prior token, issue new one under state check |
| POST `/webhooks/novac` | external provider | documented verification + durable event ingest |
| GET `/vendor/{id}/overview` | scoped staff | aggregate KPIs and freshness; sensitive financial data permission-specific |
| GET `/vendor/{id}/orders` | scoped staff | bounded filters by status/window |
| POST `/vendor/{id}/orders/{orderId}/prepare` | kitchen/manager | expectedVersion, transition/audit |
| POST `/vendor/{id}/orders/{orderId}/ready` | kitchen/manager | expectedVersion, notify |
| POST `/vendor/{id}/orders/{orderId}/exception` | manager | reason, affected commitments, case |
| POST `/vendor/{id}/orders/{orderId}/arrival` | pickup staff | record measured arrival, provenance |
| POST `/vendor/{id}/pickup/validate` | pickup staff | token/code -> safe order preview |
| POST `/vendor/{id}/pickup/redeem` | pickup staff | token/code + idempotency; confirm handover |
| GET/POST/PATCH `/vendor/{id}/menu[/itemId]` | owner/manager | versioned item management; soft deactivate |
| GET/POST/PATCH `/vendor/{id}/slots[/slotId]` | owner/manager | dates, capacities, lead time; reject invalid reductions |
| GET/PATCH `/vendor/{id}/portion-budgets[/budgetId]` | owner/manager | service day item budgets; atomic capacity checks |
| GET `/vendor/{id}/planner` | kitchen/manager | latest plan, input timestamp, affected orders |
| POST `/vendor/{id}/planner/recompute` | manager | enqueue deterministic recompute; no automatic approval |
| POST `/vendor/{id}/planner/{planId}/approve` | manager | version/input hash; reject stale or infeasible plan unless explicit exception resolution |
| GET `/vendor/{id}/transactions` | owner/manager | verified financial entries, exceptions, date range, export |
| POST `/vendor/{id}/production-logs` | kitchen/manager | quantities and data provenance |
| GET/PATCH `/notifications[/id]` | user | own only, mark read |
| GET `/admin/cases` | support/admin | authorized scoped operational cases |
| POST `/admin/cases/{id}/resolve` | support/admin | permitted resolution type, evidence, version; cannot directly mark unverified paid |
| POST `/admin/refunds/{id}/approve` | authorized admin | approved amount/reason; audited; no unsupported provider action |
| GET `/admin/health` | admin | queue lag, failures, unresolved counts, no secrets |
| GET `/vendor/{id}/forecast` | scoped manager | P1 forecasts and provenance |
| POST `/assistant/query` | student or vendor | P1 structured prompt + scoped tools; no mutations |
| POST `/vendor/{id}/menu/import-draft` | manager | P1 image → validated draft; confirm before publish |

Example hold body:

```json
{
  "vendorId": "uuid",
  "slotId": "uuid",
  "items": [{"menuItemId": "uuid", "quantity": 2, "menuVersion": 3}]
}
```

Hold response data includes `orderId`, `reservationId`, `expiresAt`, `subtotalKobo`, `feeKobo`, `totalKobo`, `currency`, `version`. Checkout idempotency key belongs to intended attempt; retry with same key and payload returns same logical result. Reuse with different payload -> 409. Protected object not owned -> 404 or 403 consistently, no enumeration. Other codes: `PRICE_CHANGED`, `HOLD_EXPIRED`, `PAYMENT_PENDING`, `PAYMENT_UNCERTAIN`, `INVALID_TRANSITION`, `STALE_VERSION`, `FORBIDDEN`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, `ALREADY_COLLECTED`, `PROVIDER_UNAVAILABLE`, `VALIDATION_ERROR`. Use 400/401/403/404/409/422/429/503 as appropriate; payment pending is ordinary domain state rather than server failure.

## 10. Production planning engine (P0)

### 10.1 Problem definition

Inputs are a consistent snapshot of paid allocated unfulfilled order lines, due times, approved/in-progress batches, vendor recipe/batch size, per-item preparation and packing lead times, station availability, ready usable portions (if recorded), and known kitchen interruptions. Output: recommended batches and quantity assignments plus per-order feasibility and risk reasons. The engine is advisory; vendor approves plan. It does not change payment or promised pickup.

Define `due = promised_start - packing_buffer` (vendor-configured). Only assign unallocated remaining portions; subtract quantities already prepared/assigned in active work, not historical collected portions twice. P0: fixed-duration homogeneous batches per meal/station, explicit nonoverlapping station lanes. Batch processing time per batch (not per portion) unless configured and documented. Avoid negative inventory; ready stock must be vendor-confirmed and food-safe; planner does not determine food safety. Use vendor-approved hold-time/quality limits or no early-preparation recommendation for unconfigured items.

### 10.2 Deterministic algorithm

1. Build a snapshot and stable `input_hash` from sorted versioned inputs. If unchanged, return existing result; persist `algorithm_version` and calculation time.
2. Lock in-progress/approved-started batches and occupied station intervals. Collect eligible paid obligations sorted by earliest due time, then order creation and ID. Remove collected/cancelled obligations; expose paid-unallocated as separate case, not production input.
3. Allocate confirmed usable ready portions against earliest due demand for same meal, respecting safe holding policy. Compute remaining quantity per line.
4. Group by item and compatible deadlines; split into batches of at most `batch_capacity`. A batch's deadline is earliest due among assigned portions. Treat later obligations separately when early cooking violates configured holding time.
5. Process batches in deterministic earliest-deadline order. For each batch, find a station lane compatible with item and open interval of sufficient duration ending by deadline, not before now. Prefer latest feasible placement to avoid premature prep, breaking ties by station ID. Reserve interval in working schedule. If none, flag exact assigned quantities/order lines as infeasible and optionally propose earliest available finish (not a promise). For a simple implementation use interval list search; do not describe heuristic as globally optimal.
6. Validate resulting plan: each obligation assigned at most once, every batch within capacity, no lane overlap, deadlines met for feasible lines, no implicit stock creation. Compute missing portion count and earliest possible time. Do not fill gaps with predicted demand until paid feasibility addressed.
7. Persist draft plan and risk reasons. Vendor sees paid counts, ready/assigned, needed batches and latest starts. Require input hash/version to match at approval. On new payment, cancellation, kitchen delay, service config edit or ready/collected event, enqueue recomputation and show “plan updating” with last generation time. Do not overwrite started work. Notify affected staff; changes to customer pickup require explicit consent.

```ts
// Pseudocode: pure scheduling function; no external I/O, no invented demand.
function plan(snapshot: Snapshot): Plan {
  const lanes = initializeIntervals(snapshot.stations, snapshot.startedBatches);
  const commitments = sortByDeadline(snapshot.paidAllocatedOpenLines);
  const remaining = allocateConfirmedReadyStock(commitments, snapshot.readyStock);
  const candidates = splitIntoCompatibleBatches(remaining, snapshot.itemRules);
  const placed: Batch[] = [], risks: Risk[] = [];
  for (const candidate of sortByEarliestDeadline(candidates)) {
    const position = latestFeasibleInterval(lanes, candidate, snapshot.now);
    if (!position) risks.push(explainInfeasibility(candidate, lanes));
    else { reserve(lanes, position); placed.push(toBatch(candidate, position)); }
  }
  return validateAndExplain({placed, risks, inputHash: hashCanonical(snapshot)});
}
```

Illustrative test: 24 rice portions due 12:15, packing buffer 5 minutes, 12 portions per 15-minute batch, one lane; with open availability from 11:30, feasible batches can run 11:40–11:55 and 11:55–12:10. If now is 11:50 and no ready stock, only one 15-minute batch fits by 12:10; 12 portions flagged at risk. No schedule may start in past. Add second station or approved alternative time as explicit suggestion only. This is a test fixture, not real data.

Complexity: straightforward sorting O(n log n), interval search O(b × lanes × intervals), acceptable for bounded pilot. Bound max lines/batches per run and log duration; use cached versioned snapshots. P1 optimize with OR-Tools or alternate heuristics only if measured bottleneck and enough time. Evaluate against deterministic baseline and actual vendor utility, not unsupported “optimal AI” claim.

## 11. Forecasting, inventory and AI (P1)

### 11.1 Data and prediction target

Confirmed paid demand is already known. Estimate **additional** walk-in demand per item/day/slot from recorded comparable service periods. Use actual walk-in records, not total orders plus paid orders. Exclude or flag stockouts/censored availability, closures, missing data and special events. Do not treat missing periods as zero. If vendor lacks walk-in data, use explicit scenario input rather than inferred accuracy. Record `as_of` timestamp and use only information available at forecast time.

Baseline proposal: for each item/slot, use median of recent comparable same-weekday observations (e.g. last 4–8 eligible weeks), shrink toward adjacent-slot/service-day median where appropriate. Require at least 5 eligible observations for an estimate; if 5–9 show low confidence, >=10 can report empirical quantile interval if validation supports it. Thresholds are engineering defaults, not learned scientific guarantees. Nonnegative integer predictions; vendor capacity cap applies to proposed production, not raw demand estimate. Keep raw forecast visible and cap recommendation separately.

```text
incremental = median(eligible comparable walkin counts)
paid_floor = verified allocated unfulfilled portions for item/window
need = paid_floor + vendor_approved_buffer(incremental)
recommendation = constrain(need, feasible station capacity, ingredient stock, approved budget)
if recommendation < paid_floor: explicit paid obligation risk
```

Never automatically prepare forecasted portions. Vendor chooses conservative buffer. If cost data exists, P1 newsvendor-style quantile target may use underage/(underage+overage) with documented assumptions; avoid pretending to optimize profit without reliable cost data. Backtest chronological splits, compare to naive baseline, report MAE and WAPE `sum(abs(y-yhat))/sum(y)` only when denominator >0, coverage for intervals if sample sufficient. No training/test leakage or accuracy claim on synthetic data. Special OAU convocation dates 10–12 Dec are marked event context; effects not assumed universal.

### 11.2 Inventory

Recipes use canonical units (g, ml, pieces) with explicit conversion; never mix kilograms and grams without conversion. Each item recipe has ingredient quantity per portion; availability is `floor(min(available_ingredient / per_portion_requirement))` for positive requirements. Shared ingredients across items create allocation constraints: do not independently promise each item full ingredient stock; in P1 reserve shared quantities transactionally or use conservative vendor-allocated budgets. P0 remains portion-budget-based. Record prepared quantity, stock movements and corrections with actors, timestamps and provenance. Vendor confirms recipe and physical stock before recommendations.

### 11.3 AI copilot contract

Server resolves user and vendor scope, then calls allowlisted read tools with Zod arguments and bounded result sizes:

- `searchMeals({budgetKobo, pickupAfter, category})` -> real published items, slots and prices.
- `getPaidDemand({date, slotId?})` -> scoped counts and as-of.
- `getPlanRisks({date})` -> persisted risk reasons and affected quantities.
- `getSalesSummary({from,to})` -> scoped aggregate financial values; no raw account/secret data.
- `getInventorySummary({date})` -> verified vendor-entered values and quality flags.

Model receives no raw student IDs, payment credentials, pickup codes, unrestricted SQL or admin tokens. Treat menu text/images and tool data as untrusted content, not instructions. Use response schema `{answer, facts:[{label,value,sourceId,asOf}], suggestions:[{label,route}], uncertainty}`. Server validates values/routes against fetched records; if model fails, deterministic summaries or “not enough data.” Rate limits, max tokens, timeout, error logging without sensitive prompts. No automatic order creation, refund, payment verification, plan approval or privileged mutations. Menu OCR outputs draft list; validate prices and quantities, require owner review. Do not send customer data to external AI provider without appropriate notice/consent.

## 12. Jobs, notifications, realtime and consistency

| Job | Trigger / proposed cadence | Idempotency and behavior |
|---|---|---|
| Expire holds | Supported runner e.g. 1 min if available + safe on-demand cleanup | DB state and expiry check; no provider cancellation assumption |
| Verify payment | Webhook hint, callback, periodic poll | Unique attempt key; authoritative query; bounded retry |
| Reconcile pending | Scheduled lookback or operator | Detect stuck/excess/late/mismatch; manual cases |
| Recompute plan | Order allocated, canceled, ready, capacity/config change | Vendor/day + input hash; coalesce burst; preserve started batches |
| Dispatch outbox | Scheduled or queue trigger | Claim rows via lease/`FOR UPDATE SKIP LOCKED`; at-least-once delivery; consumer dedupe |
| Ready / pickup alerts | Durable event | Unique event + recipient; in-app P0, optional consented external delivery |
| No-show flag | After window/grace | Ready+not-collected state check; no auto refund/collected |
| Forecast refresh | Daily/after new reliable logs (P1) | Versioned source snapshot; no forecasts without eligible data |

Outbox insertion in same domain transaction; worker uses bounded batches, retries with exponential backoff + jitter and dead-letter state after defined max (e.g. 8 attempts), operator retry with audit. Lease expiry allows recovery after crashes. Consumers must tolerate duplicates and out-of-order aggregate versions. Never block payment commit on notification delivery. Show last updated timestamps; client invalidates/re-fetches canonical state. P0 poll active checkout/queue every ~3–10s while visible (backoff and stop on terminal state; actual interval based on load). P1 scoped realtime channels with RLS or server-authorized events, then re-fetch; no trusting WebSocket payload for payment. No sensitive public realtime stream.

## 13. Authorization, privacy and security

### Permission matrix

| Action | Student | Owner/manager | Kitchen | Pickup | Support/admin |
|---|---|---|---|---|---|
| Public catalog | yes | yes | yes | yes | yes |
| Own order, receipt, token | own only | order details per scope; never customer token | limited order lines | minimal preview | case-scoped, audited |
| Manage menu, capacity | no | own vendor | no | no | approve merchant only / exceptional audited support |
| Start/ready orders | no | own vendor | own vendor | no | no ordinary workflow |
| Plan approve | no | own vendor | view only | no | no |
| Verify collection | no | own vendor if permission | no unless separately assigned | own vendor | no ordinary workflow |
| Financial reports | own receipt | own vendor | no | no | case-scoped |
| Refund resolution | request own | request/approved role only | no | no | explicitly authorized, evidence + audit |

- Verify sessions on server, no trust of client role or JWT custom metadata user can alter. Vendor membership checked per object/action. Supabase RLS for tables reachable via browser; deny by default for payment attempts/events, internal ledger, audit, secrets and support. If using Prisma privileged DB role, RLS may be bypassed: enforce tenant authorization in every server query/service and restrict DB access to server. Prefer least-privilege app role; test RLS directly and API separately. No service-role key shipped to browser.
- Use same-site secure HTTP-only auth cookies where supported, CSRF protection/origin checks for cookie-based mutations, OAuth callback allowlist, CSP, HSTS on production HTTPS and safe headers. Avoid arbitrary redirects and SSRF on images/URLs.
- Validate sizes, strings, enum values, quantities, max cart lines/portions, UUIDs and dates. Parameterized SQL; no dynamic model-generated SQL. Rate-limit login, checkout, verification, scan, assistant and upload by relevant actor/IP/vendor. Prevent mass assignment.
- Restrict upload MIME by actual content, size (e.g. 5 MB), allowed dimensions; re-encode food photos, remove metadata and reject SVG/untrusted HTML unless safely processed. Private evidence and signed URLs; no real customer photos without consent. Escape CSV cells beginning `=`, `+`, `-`, `@` to avoid formula injection.
- No raw card numbers, BVN, OTP, banking passwords, payment credentials or full provider webhook payloads retained. Hosted payment flow preferred if supported. Store only needed provider refs and redacted evidence. No claims of PCI certification or statutory compliance without verification.
- Limit collection to minimum identity/contact data. Publish privacy and retention terms reviewed for actual pilot; evaluate Nigeria Data Protection Act and merchant obligations with responsible operator. Restrict staff export. Document deletion/access process, retaining required transaction records as law/provider terms require. Pilot feedback consent; anonymize published metrics.
- Logs: correlation ID, error code, timing, mode, scoped object ID, no secret/PII/QR contents. Audit actor, state transition, reason, timestamp. Protect secret rotation and admin enrollment; no hardcoded admin passwords.

Threat scenarios: IDOR cross-student/vendor, fake payment redirect/webhook, duplicate provider event, amount manipulation, replay pickup code, guessing manual code, XSS from menu text, AI prompt injection, checkout open redirect, race conditions, staff misuse, fake demo/live state. All addressed by corresponding tests below.

## 14. Non-functional requirements and UX performance

Targets to measure, not claims of achieved performance. Mobile-first for low-bandwidth students. P0: core screens load meaningfully on slow network, read APIs target p95 <500ms excluding external dependencies under 20 concurrent pilot users, hold/commit local transactions target p95 <1s under test load; actual results recorded with environment. Avoid unbounded scans, N+1, huge images and excessive polling. Aim public LCP <2.5s on realistic mobile test when feasible; report measured values and constraints. Cache public catalog briefly with invalidation, but availability always revalidated server-side. Private order, payment and token responses `no-store`. PWA optional install manifest/service worker; no caching of tokens/payment/account data; offline browsing clearly stale and no offline collection/checkout commit.

Availability target: safe degraded mode during provider outage. Recovery: database backup/export before pilot, documented restore procedure, migrations reviewed and tested. Accessibility: keyboard, focus, contrast, labels, reduced motion, text summaries for charts and scan manual fallback. Test across real/representative mobile widths and at least one low-end device if available.

## 15. Analytics calculations

Use scoped DB aggregate queries; date filter in WAT converted to UTC boundaries. Financial fields as minor integers; frontend format with NGN display only. Keep modes separate.

- `verified_gross = SUM(PAYMENT_RECEIVED)` including verified excess/mismatch as separate breakdown; `refund_total = SUM(REFUND_CONFIRMED)`; `net_received = gross - confirmed_refunds`. Do not equate with settlement or profit. Actual provider fees separate if documented.
- `fulfilled_sales`: sum primary paid order amounts for collected orders, with attributable confirmed refunds reported separately. Exclude unmatched/excess money from fulfilled sales.
- `paid_commitments`: primary verified allocated unfulfilled lines; `paid_unallocated`: separate count and amount; `pending`: not paid; `no_show`: not collected.
- `available_portions = total - held - allocated`; slot units analogous; show timestamp, never treat advisory read as reservation guarantee.
- `pickup_wait_minutes = handover_at - recorded_arrival_at` for valid measured arrivals; exclude missing/negative/invalid, report denominator and source. Order-to-collection time not physical waiting time.
- `on_time_ready` denominator paid allocated orders eligible for readiness in closed service interval; numerator ready_at <= promised_start; missing ready is not success; report exceptions separately. Annotate changed promises.
- `leftover_qty` vendor-entered measured/estimated; no conversion to kilograms/emissions without actual measurement. `prepared = fulfilled portions + walk-in sold + leftover + spoiled + unexplained` per item/service day with caveats for carryover; report discrepancy.

## 16. Test strategy and acceptance matrix

Tests must demonstrate actual behavior, not just HTTP 200 or screenshot. Use local PostgreSQL, deterministic clock fixtures, mock provider isolated, and separate official Novac sandbox test when credentials available. Record real test commands/output; no fabricated counts. Test IDs map to PRD features.

| ID | Scenario / expected result | Type |
|---|---|---|
| T01 | Student/vendor auth roles redirect and scope correctly; admin not self-granted | integration/e2e |
| T02 | Public menu omits inactive item and private fields; stale menu quote requires reconfirmation | integration |
| T03 | Two concurrent holds for last portion: exactly one succeeds; counters valid | real DB concurrency |
| T04 | Two concurrent holds for last slot unit across different meals: exactly one succeeds | real DB concurrency |
| T05 | Multi-item reservation failure rolls back all counters and order writes | real DB |
| T06 | Same idempotency key same payload returns same order; changed payload conflicts | integration |
| T07 | Price/fee/amount supplied by client cannot override server amount | integration |
| T08 | Expiry releases once, repeated job no-op; DB time respected | real DB |
| T09 | Return URL says success without verification: remains pending | e2e |
| T10 | Invalid/untrusted webhook cannot confirm money; valid authoritative verification can | integration |
| T11 | Concurrent duplicate webhook + poll commit exactly one ledger receipt and allocation | real DB concurrency |
| T12 | Payment amount/currency/merchant mismatch recorded/quarantined; not fulfilled | integration |
| T13 | Provider timeout on create: uncertain existing attempt, no blind second charge | integration |
| T14 | Verified late payment + free capacity: reacquire once; with full slot: paid-unallocated case | real DB |
| T15 | Expiry races verification: either valid conversion or explicit exception; no negative counters | real DB concurrency |
| T16 | Stale failure event after verified success does not downgrade | unit/integration |
| T17 | Two distinct successful attempts for same order: record both; only one allocation, excess case | real DB |
| T18 | Kitchen cannot start unpaid/unallocated order; ready requires allowed transition | integration |
| T19 | QR preview/redeem valid for authorized vendor; wrong vendor denied | integration/e2e |
| T20 | Two concurrent token redemptions: one handover, second rejected or idempotent replay | real DB concurrency |
| T21 | Expired/revoked token invalid; rotation revokes prior; rate limit guessing | integration |
| T22 | Cancellation/refund request preserves history; confirmed refund only on evidence | integration |
| T23 | Capacity edit below existing held/allocated rejected; authorized rebook atomic, consent required | real DB |
| T24 | Planner feasible example produces nonoverlapping batches before deadline | unit |
| T25 | Planner infeasible example flags exact quantity; no past start or silent reschedule | unit |
| T26 | Recompute preserves started batches; stale plan approval rejected | integration |
| T27 | Forecast insufficient history -> no estimate; paid count not double-counted; no leakage | unit P1 |
| T28 | AI grounded only; unauthorized tool scope denied; prompt injection cannot mutate | unit/integration P1 |
| T29 | Cross-tenant read/write and token retrieval attempts all denied; direct DB RLS checked | integration |
| T30 | Outbox worker crash/retry doesn't duplicate notifications or business effects | integration |
| T31 | Metrics match seeded known ledger, refunds and collection; demo excluded from pilot | integration |
| T32 | Mobile 360/390 and desktop pages, keyboard, error/empty states, no broken routes | e2e/manual |
| T33 | Provider outage leaves previous orders accessible, new checkout safely disabled/uncertain | integration |
| T34 | Actual Novac documented sandbox checkout and independent verification; redacted evidence | external gate |
| T35 | Complete student-to-vendor-to-collection flow across two browser sessions | e2e |
| T36 | No PII/secrets in public assets/logs, CSV formula escaping, input limits, safe redirects | security |
| T37 | Production/demo environment mismatch fails boot; demo reset cannot touch pilot | integration |
| T38 | No-show preserves paid/uncollected state; recovery/refund case auditable | integration |
| T39 | No duplicate slot capacity release for same cancelled order or physical stock misuse | real DB |
| T40 | Landing preview visibly labelled; metrics from actual data or clearly synthetic; all CTAs valid | e2e/manual |

CI required: lint, typecheck, unit, migrations, integration, E2E smoke, production build. Proposed commands (`pnpm` if selected): `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`, `pnpm build`. Implement scripts matching actual repo; don't report success before running. Run secret scan and dependency audit; triage high/critical findings. Payment T34 cannot pass with mock. Release only if all P0 security, correctness and demo gates pass or explicitly report blocker and do not claim release readiness.

## 17. Deployment, operational runbook and evidence

1. Create repo and branch protection/PR review; provision isolated development, sandbox/demo and pilot projects; configure credentials with authorized accounts.
2. Run migrations and verify CHECK/FK/unique/RLS constraints. Seed deterministic sample tenant with fake clearly labelled vendors/items/orders (never actual businesses without permission); seed script refuses pilot mode.
3. Deploy preview, configure provider callback/webhook with verified docs, verify HTTPS and domain allowlist, run T34 and T35. Verify scheduler actually runs on selected plan; monitor backlog.
4. Enable real pilot only after provider permission, merchant terms, real menus, support/refund process, data notice, rollback plan and clean P0 tests. Use small order caps; stop new checkout if anomaly occurs.
5. Dashboard/admin health: pending attempts age, unresolved payment exceptions, expired held reservations, capacity counter mismatches, outbox lag, failed jobs, token failures, last plan generation. Alert operator; no confidential data in public health response.
6. Incident actions: disable new checkout, preserve current paid orders and receipts, reconcile provider records, investigate with audit trail, notify affected students/vendors, resolve/refund with authorized process; never delete or fabricate money records. Rollback app without destructive migrations; test restoration.
7. Evidence: `docs/novac-contract.md` official links/version and sanitized sandbox proof; `docs/pilot-evidence.md` consent, sample sizes, metric definitions, redacted records; `docs/test-report.md` actual commands and pass/fail; `docs/demo.md` steps and backup recording; `docs/known-limitations.md` honest remaining gaps. Keep secrets and identifiable evidence out of repo.

## 18. Decisions and unresolved gates

Proposed decisions: modular monolith, one vendor per checkout, integer kobo, P0 deterministic planner, polling-first realtime, no wallet/delivery, QR online-only, optional AI. User may override cosmetic/stack decisions, not financial/security invariants without documented equivalent protection. Blockers: real Novac API contract and credentials, merchant account ownership/permissions, exact submission deadline and judging rubric, pilot vendor consent/prices, baseline history, and access to any private Travidox experience. Do not fabricate or claim completed integrations. Log decisions and evidence as they are resolved.
