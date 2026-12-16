# Architecture

How Cadenro is put together: the parts, the order model, how a payment is verified, how the cooking plan is made, how events reuse the order path, and the data model. For what the product does and why, start with [PROJECT.md](PROJECT.md). For the claims and the tests that prove them, see [docs/TECHNICAL_EVIDENCE.md](docs/TECHNICAL_EVIDENCE.md).

Everything below names real files. Function names are the exported functions in `src/modules`.

## The system

One Next.js application serves the public site, the student app, the kitchen app, the support console and a versioned JSON API. All state lives in one PostgreSQL database. Novac is the only external service that money depends on.

```mermaid
flowchart LR
  student["Student<br/>(phone browser)"]
  kitchen["Kitchen staff<br/>(owner, manager, kitchen, pickup)"]
  support["Support and admin"]

  subgraph vercel["Vercel"]
    app["Next.js app<br/>pages + /api/v1 route handlers"]
    cron["Daily cron<br/>/api/v1/jobs/run"]
  end

  db[("PostgreSQL (Neon)<br/>constraints, triggers,<br/>row locks")]
  novac["Novac API<br/>hosted checkout + verify"]

  student --> app
  kitchen --> app
  support --> app
  cron --> app
  app <--> db
  app -- "create checkout, verify<br/>(outside DB transactions)" --> novac
  novac -- "webhook (unsigned, a hint only)" --> app
  student -- "pays on Novac's page" --> novac
```

- **No separate backend.** Server components read through the same modules the API calls. Every mutating API route a browser calls checks the session, the role and the origin (`assertSameOrigin`), and every read or write of a kitchen's data checks that the caller works for that kitchen. The two other mutating routes authenticate differently: the job runner needs a bearer secret, and the Novac webhook is never trusted at all.
- **The database enforces the rules that matter most.** Capacity counters cannot go over their total or below zero, an order cannot be marked preparing without a verified payment and an allocation, and the audit and status logs refuse updates and deletes. See [db/migrations/0001_core.sql](db/migrations/0001_core.sql).
- **Provider calls never sit inside a database transaction.** Checkout creation and verification talk to Novac first, then commit what they learned in one short transaction.
- **Background work is idempotent.** Hold expiry, payment polling, notification dispatch and no-show flagging run from the daily cron, after requests while the app is in use (`maybeRunJobs`, throttled per instance), and from `npm run jobs:run`. Correctness never depends on a job running on time: an expired hold is also refused when someone tries to use it.

## Modules

```mermaid
flowchart TB
  subgraph app["src/app"]
    pages["(marketing) · app · vendor · admin · auth"]
    api["api/v1"]
  end

  subgraph modules["src/modules"]
    catalog["catalog<br/>menus, versions, dishes"]
    reservations["reservations<br/>createHold, expireHold"]
    payments["payments<br/>startCheckout, verifyAttempt,<br/>pollPendingAttempts, webhook"]
    orders["orders<br/>state changes, audit, outbox"]
    planning["planning<br/>buildSnapshot, planner, approvePlan"]
    fulfilment["fulfilment<br/>markPreparing, markReady,<br/>pickup codes, redeemPickupCode"]
    events["events<br/>enquiries, quotations, checkEventFit"]
    notifications["notifications"]
    jobs["jobs<br/>runJobsOnce, dispatchOutbox"]
    other["reviews · feedback · support · analytics · demo"]
  end

  lib["src/lib<br/>db, auth, session, config, money, time"]

  pages --> modules
  api --> modules
  reservations --> orders
  payments --> orders
  payments --> events
  fulfilment --> orders
  events --> planning
  events --> payments
  jobs --> payments
  jobs --> reservations
  jobs --> notifications
  modules --> lib
```

| Module | Owns | Key files |
|---|---|---|
| catalog | Published menus, menu versions, dishes, service days, pickup windows | [src/modules/catalog/index.ts](src/modules/catalog/index.ts) |
| reservations | The hold: portion budgets and the pickup window locked in a fixed order in one transaction | [src/modules/reservations/index.ts](src/modules/reservations/index.ts) |
| payments | Provider adapters (Novac, the labelled simulator), checkout, verification, the untrusted webhook | [src/modules/payments/](src/modules/payments) |
| orders | Every state change, the status-event log, the audit log, support cases and the outbox | [src/modules/orders/common.ts](src/modules/orders/common.ts) |
| planning | The planner snapshot, the deterministic planner and plan approval | [src/modules/planning/planner.ts](src/modules/planning/planner.ts) |
| fulfilment | Preparing and ready, pickup codes, scanning and redemption, no-shows | [src/modules/fulfilment/index.ts](src/modules/fulfilment/index.ts) |
| events | Enquiries, messages, versioned quotations, the capacity check through the planner | [src/modules/events/index.ts](src/modules/events/index.ts) |
| jobs | One pass of every background job, and the outbox dispatcher with retries | [src/modules/jobs/index.ts](src/modules/jobs/index.ts) |

## An order keeps four states apart

Being paid, holding a place, being cooked and being refunded are separate facts, each in its own column with a database check (`orders.payment_state`, `allocation_state`, `fulfillment_state`, `refund_state`). Every change is written to `order_status_events` with its domain, actor and reason.

```mermaid
stateDiagram-v2
  direction LR
  state "Payment" as P {
    [*] --> UNPAID
    UNPAID --> PENDING: first checkout created
    PENDING --> VERIFIED: Novac confirms (verifyAttempt)
  }
  state "Allocation" as A {
    [*] --> NONE
    NONE --> HELD: createHold
    HELD --> ALLOCATED: verified in time
    HELD --> RELEASED: hold expired or cancelled
    RELEASED --> ALLOCATED: paid late, room left
    RELEASED --> EXCEPTION: paid late, window full (case)
    EXCEPTION --> RESOLVED: support
  }
  state "Fulfilment" as F {
    [*] --> NOT_STARTED
    NOT_STARTED --> PREPARING: only if VERIFIED and ALLOCATED
    PREPARING --> READY
    READY --> COLLECTED: redeemPickupCode, once
    READY --> NO_SHOW: window passed
  }
```

A failed or abandoned payment attempt is recorded on the attempt itself (`payment_attempts.status`); it never moves the order's payment state. The refund state (`NONE`, `REQUESTED`, `APPROVED`, `PENDING`, …) is recorded by support with evidence; Cadenro does not execute refunds through an API.

## How a payment is verified

The browser's return, a webhook and the background poll can each *start* a check. Only Cadenro's own call to Novac can end one.

```mermaid
sequenceDiagram
  autonumber
  actor S as Student
  participant C as Cadenro
  participant DB as PostgreSQL
  participant N as Novac

  S->>C: Pay (idempotency key)
  C->>DB: payment attempt CREATED, unique reference and nonce
  C->>N: create checkout (outside any transaction)
  N-->>C: hosted checkout address
  C->>DB: attempt CHECKOUT_PENDING
  C-->>S: redirect to Novac
  S->>N: pays (test card in test mode)
  par any of these may ask for a check
    N-->>C: webhook (unsigned: a hint, never evidence)
  and
    S->>C: returns from checkout
  and
    C->>C: background poll (pollPendingAttempts)
  end
  C->>N: verify the reference (verifyAttempt)
  N-->>C: status, amount, currency, channel, merchant
  alt success, and reference, nonce, amount, currency and merchant all match
    C->>DB: one transaction: attempt VERIFIED, one ledger entry, hold converted to an allocation once
    C->>DB: status events, audit, outbox (notifications)
  else wrong amount, another merchant, a second payment, or paid after the window filled
    C->>DB: record the money and open a support case; no silent credit, nothing sold twice
  else pending, failed or unreachable
    C->>DB: order stays unpaid; the poll keeps asking with backoff
  end
```

The rules, the failure cases and the tests for each are in [docs/TECHNICAL_EVIDENCE.md](docs/TECHNICAL_EVIDENCE.md). The Novac calls themselves, with redacted sandbox evidence, are in [docs/NOVAC_INTEGRATION.md](docs/NOVAC_INTEGRATION.md).

## How the cooking plan is made

The planner is a pure function: the same snapshot always gives the same plan and the same input hash. It is a deterministic greedy scheduler (earliest deadline first), not machine learning and not a forecast.

```mermaid
flowchart TB
  snap["buildSnapshot<br/>verified + allocated orders not yet ready,<br/>stations and their hours, prep times, batch sizes,<br/>work already started"]
  group["Group paid portions by dish<br/>into batches up to the batch size"]
  deadline["Deadline per batch =<br/>earliest pickup due − packing buffer"]
  edf["Forward pass: pack on-time batches<br/>at the earliest free start on their station,<br/>earliest deadline first"]
  late["Late batches get the earliest slot left,<br/>never displacing on-time work,<br/>and are reported with the exact shortfall"]
  slide["Backward pass: on-time batches slide<br/>as late as their deadline allows<br/>(fresher food)"]
  out["Plan: batches with start and end per station,<br/>risks with the exact shortfall in minutes,<br/>input hash (FNV-1a 64)"]

  snap --> group --> deadline --> edf --> late --> slide --> out
  out --> approve["Kitchen approves the plan<br/>(the hash is recorded)"]
```

Started work is never re-planned, and unpaid holds never enter the plan. Details and the worked example from the tests: [docs/INNOVATION.md](docs/INNOVATION.md) and [src/modules/planning/planner.ts](src/modules/planning/planner.ts).

## Events and catering reuse the order path

An event booking is an ordinary order with `kind = 'EVENT'`. It does not have its own payment path.

```mermaid
flowchart LR
  enq["Enquiry<br/>date, guests, dishes"] --> chat["Messages<br/>in the enquiry thread"]
  chat --> quote["Versioned quotation<br/>(a revision replaces the old one)"]
  quote -- "checkEventFit:<br/>planner with paid orders" --> quote
  quote --> accept["Accept the latest quotation<br/>kitchen time held 30 min"]
  accept --> pay["Ordinary checkout<br/>verifyAttempt"]
  pay -- "verified and still fits" --> order["Order: plan, kitchen board,<br/>one pickup code"]
  pay -- "verified but no longer fits" --> case["Support case<br/>(paid, not allocated)"]
```

Event orders skip the per-window pickup counters and portion budgets, which are sized for single plates; their capacity is checked by running the planner with the kitchen's paid orders. See [src/modules/events/capacity.ts](src/modules/events/capacity.ts).

## Data model

The main tables and how they connect. The full schema, with every constraint and trigger, is in [db/migrations/](db/migrations).

```mermaid
erDiagram
  users ||--o{ vendor_memberships : "works at"
  vendors ||--o{ vendor_memberships : "employs"
  vendors ||--o{ menu_items : "publishes"
  vendors ||--o{ service_days : "opens"
  service_days ||--o{ pickup_slots : "has"
  service_days ||--o{ portion_budgets : "limits"
  users ||--o{ orders : "places"
  vendors ||--o{ orders : "receives"
  pickup_slots ||--o{ orders : "collected in"
  orders ||--o{ order_items : "contains"
  orders ||--o{ reservations : "held by"
  orders ||--o{ payment_attempts : "paid through"
  payment_attempts ||--o{ payment_events : "provider answers"
  orders ||--o{ financial_entries : "ledger"
  orders ||--o{ order_status_events : "history"
  orders ||--o{ collection_tokens : "pickup code"
  collection_tokens ||--o{ collection_events : "scans"
  orders ||--o{ support_cases : "exceptions"
  service_days ||--o{ production_plans : "approved plan"
  event_requests ||--o{ event_quotes : "versions"
  event_requests ||--o{ event_messages : "thread"
  event_requests ||--o| orders : "becomes"
```

- **Money** is stored as whole kobo in `bigint` columns, and every price and fee is computed on the server ([src/lib/money.ts](src/lib/money.ts)).
- **Time** is stored in UTC and shown in West Africa Time ([src/lib/time.ts](src/lib/time.ts)).
- **Idempotency:** holds, checkouts, pickup scans and quotation acceptance each take an idempotency key (stored in `idempotency_keys`, `payment_attempts` or `collection_events`), so a retried request returns the first result instead of acting twice.
- **Append-only logs:** `audit_logs` and `order_status_events` have triggers that refuse updates and deletes.

## Configuration and modes

`DATA_MODE` (`demo` or `pilot`) and `PAYMENT_MODE` (`mock`, `novac_sandbox`, `novac_live`) are read once at boot, and unsafe combinations stop the app: simulated payments with real data, live money without pilot data, live keys and an explicit opt-in, or a test key in live mode. See [src/lib/config.ts](src/lib/config.ts) and its tests in [tests/unit/config.test.ts](tests/unit/config.test.ts). The live app runs with `demo` data and `novac_sandbox`.

## The documentation layer

[PROJECT_MANIFEST.json](PROJECT_MANIFEST.json) holds what the project says about itself. [src/lib/project/manifest.ts](src/lib/project/manifest.ts) validates it, and [src/lib/project/render.ts](src/lib/project/render.ts) turns it into [PROJECT.md](PROJECT.md), the focused documents in `docs/`, the README claims table and [llms.txt](llms.txt) (`npm run docs:generate`). `npm run judge` reads its claims from the same file, and [tests/unit/project-docs.test.ts](tests/unit/project-docs.test.ts) fails when a named file is missing, a claim's tests no longer match, a generated document is out of date or a Markdown link is broken.
