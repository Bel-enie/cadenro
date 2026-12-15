<!-- Source: PROJECT_MANIFEST.json. Edit the manifest, then run npm run docs:generate; npm run docs:check fails while this file is out of date. -->

# Innovation

What is new in how Cadenro works, how the cooking plan is made, and what is deliberately not built. The planner is a deterministic scheduling algorithm, not machine learning.

[Live app](https://cadenro.vercel.app) · [Why we built Cadenro](https://cadenro.vercel.app/project) · [README](../README.md) · [Project overview](../PROJECT.md) · [Architecture](../ARCHITECTURE.md)

## The central idea

> Cadenro connects student food reservations, verified financial commitments and kitchen production decisions within one campus commerce system.

In most food ordering, the payment is the end of the student's journey. In Cadenro it is the start of the kitchen's. Only an order whose payment Cadenro has verified with Novac counts as demand, and only that demand is planned and cooked.

The same verified commitment drives capacity (a pickup place and a portion are firmly allocated), production (the planner batches and schedules it), and fulfilment (the kitchen can only prepare a paid, allocated order, and the student collects it once).

### From a verified payment to a plate

1. **Reservation.** One transaction holds the portions and the pickup place for 10 minutes. Nothing is charged and nothing is oversold.
2. **Verified commitment.** Cadenro asks Novac itself; reference, amount, currency, environment, a per-attempt nonce and a payment channel must all check out. The hold becomes an allocation exactly once.
3. **Confirmed demand.** The allocated order enters the kitchen's paid demand. Unpaid holds are shown separately and never cooked against.
4. **Production decision.** The deterministic planner turns paid portions into batches per dish and station, with start times and the exact shortfall when something cannot be ready.
5. **Fulfilment.** The kitchen marks preparing and ready; the student gets a signed pickup code; staff redeem it once, at that kitchen only.

### Why verification comes first

- Because the kitchen plans from payments, a payment error is a production error. If a browser redirect, a closed tab or an unpaid checkout could mark an order paid, phantom orders would enter the cooking plan and real food would be cooked for nobody.
- This is not hypothetical. During our own QA, Novac's test environment answered successful for a checkout where no card had been entered. Cadenro now treats a successful answer that names no payment channel as still pending, and its background poll waits five minutes before first checking a new checkout so it cannot settle one the student is still paying.
- So only Cadenro's own server-side check with Novac counts. Novac's webhooks are unsigned, so a webhook only triggers that check. Wrong amounts, a second payment, a payment to an unconfirmed account and a reversal each open a support case instead of being credited silently.

### How verified payments drive the kitchen

| What it decides | How | Code |
|---|---|---|
| Confirmed demand | The plan reads only orders whose payment state is VERIFIED and whose allocation state is ALLOCATED, for the service day, that are not yet ready. | [`src/modules/planning/index.ts`](../src/modules/planning/index.ts) |
| Production quantities | Paid portions of each dish are packed into batches up to the dish's batch capacity, earliest pickup first. | [`src/modules/planning/planner.ts`](../src/modules/planning/planner.ts) |
| Preparation schedule | Each batch must finish by the earliest pickup it serves minus the kitchen's packing buffer. Batches are placed earliest-deadline-first on compatible stations, then slid as late as their deadlines allow so food is fresh. | [`src/modules/planning/planner.ts`](../src/modules/planning/planner.ts) |
| Capacity | Pickup windows and daily portion budgets are counters with database checks. A hold takes them in one transaction, verification converts the hold once, and expiry or cancellation releases it once. | [`src/modules/reservations/index.ts`](../src/modules/reservations/index.ts), [`src/modules/orders/common.ts`](../src/modules/orders/common.ts), [`db/migrations/0001_core.sql`](../db/migrations/0001_core.sql) |
| Fulfilment | A database check refuses preparing or ready on an order that is not paid and allocated. Ready issues a signed pickup code; redemption is one conditional update in one transaction. | [`db/migrations/0001_core.sql`](../db/migrations/0001_core.sql), [`src/modules/fulfilment/index.ts`](../src/modules/fulfilment/index.ts), [`src/modules/fulfilment/tokens.ts`](../src/modules/fulfilment/tokens.ts) |

### Meals and catering, planned together

An event booking is an order of kind EVENT. Before a kitchen sends a quotation, and again under a lock when the customer accepts it, Cadenro runs the same planner twice: once on the kitchen's existing commitments (paid orders and live holds) and once with the event added. The event fits only if none of its portions would be late and it puts none of the kitchen's other portions at risk of being late.

Accepting holds the kitchen's time for 30 minutes and opens the ordinary checkout. The booking counts only after Cadenro has verified the payment with Novac. From then on its portions sit in the same plan as single meals: the planner packs them into batches by dish and schedules them on the same stations.

Event bookings do not use the pickup-window counters or the daily portion budgets that limit single meals; the planner's capacity check is what protects the kitchen's time. A payment that arrives after the hold lapsed is allocated only if the event still fits, otherwise it opens a support case.

> Hypothetical example. On Friday a kitchen has 36 paid portions of jollof rice due across its lunch windows. An association asks for 30 portions at 13:00. The kitchen's quotation check runs the planner with and without the event: with two jollof stations and 12-portion batches, the extra batches fit before 13:00 without making any lunch order late, so the quotation can be sent. When the organiser pays and Cadenro verifies it, the plan shows the 66 portions in batches across both stations. Had the stations been busy, the kitchen would have been told the event does not fit, with the reason, before promising anything.

## What is new in the approach

### Payment verification as the source of demand

The verified Novac payment is the gate between a reservation and the kitchen's plan, enforced by database constraints, not by convention.

Code: [`src/modules/payments/verify.ts`](../src/modules/payments/verify.ts), [`src/modules/planning/index.ts`](../src/modules/planning/index.ts), [`db/migrations/0001_core.sql`](../db/migrations/0001_core.sql).

### A deterministic, explainable production planner

An earliest-deadline-first scheduler that packs paid portions into batches, preserves started work, slides batches late for freshness and reports exact shortfalls. Same inputs, same plan, same hash.

Code: [`src/modules/planning/planner.ts`](../src/modules/planning/planner.ts).

### Capacity checks for catering through the planner

A quotation is checked by planning the kitchen's day with and without the event, so a kitchen never promises an event it cannot cook in time.

Code: [`src/modules/events/capacity.ts`](../src/modules/events/capacity.ts).

### Defending against the payment sandbox itself

Cadenro found that Novac's test environment marks a checked, unpaid checkout successful, and requires a payment channel and its own nonce before crediting anything.

Code: [`src/modules/payments/novac-provider.ts`](../src/modules/payments/novac-provider.ts).

### Claims that are checked, not just written

npm run judge holds each technical claim to the tests that prove it; a renamed or deleted test fails its claim. PROJECT_MANIFEST.json, the source of these documents, is checked against the repository by a test.

Code: [`scripts/judge.ts`](../scripts/judge.ts), [`tests/unit/project-docs.test.ts`](../tests/unit/project-docs.test.ts).

## How it differs

- **Paid demand drives production.** The cooking plan is built only from verified, allocated orders. Unpaid holds are visible but never planned.
- **Verification is server-side and strict.** Amount, currency, test or live environment, a per-attempt nonce and a payment channel must all check out before an order counts as paid.
- **The plan admits what it cannot do.** When paid orders cannot all be ready in time, the plan says which portions, by how many minutes, and why, instead of quietly moving a promised pickup time.
- **Meals and catering share one plan.** Event bookings are checked against, and then planned alongside, the kitchen's single-meal orders.
- **Collection is recorded.** A signed, expiring, single-use code closes each order, so booking is never mistaken for collection.

## How the kitchen plan is made

Deterministic greedy scheduler Algorithm version `edf-pack-then-slide/2`.

> The planner is a pure function with no clock, no randomness and no learned parameters. It is a greedy heuristic, not a proven optimum, and it does not forecast. There is no machine learning, statistical forecasting or AI model call anywhere in Cadenro.

### What it reads

- Paid demand: order lines for the service day whose payment is VERIFIED and allocation is ALLOCATED and that are not yet ready, each due at the start of its pickup window
- Menu rules per dish: preparation minutes, batch capacity and the station it needs
- Station time: availability windows minus blocked periods (or, if a station has none, from three hours before the first pickup window to the end of the last)
- Work already started: orders marked preparing, with their start times
- The kitchen's packing buffer in minutes

### What it does

1. Started work is kept exactly as it is: its time is removed from the station lanes and its portions from the demand.
2. Demand lines are sorted by due time, creation time and id; each dish's lines are packed into batches up to the batch capacity, earliest due first. A batch's deadline is the earliest pickup it serves minus the packing buffer.
3. Batches are placed earliest-deadline-first at the earliest free start on a compatible station, never before now. A batch that cannot finish by its deadline becomes a risk with its shortfall in minutes, its earliest possible finish and the reason.
4. Late work takes the earliest remaining slot so the plan stays consistent, without displacing on-time work.
5. On-time batches are slid as late as their deadlines and neighbours allow, so food is cooked close to pickup.
6. The result is validated (no over-capacity, no start in the past, no missed deadline for planned batches, no overlap) and fingerprinted with an FNV-1a 64-bit hash of the canonical input.

### What it returns

- Batches with dish, portions, station, start and end, and status PLANNED or STARTED
- Risks with the portions at risk, shortfall minutes, earliest possible finish and one of four reasons: no compatible station, no free slot from now on, deadline already passed, not enough station time
- A summary: paid portions, already in progress, planned, at risk, and whether the plan is feasible
- Busy and available minutes per station, and the input hash

### What it guarantees

- The same snapshot always produces the same plan and the same hash
- A promised pickup time is never moved to make the plan look feasible
- Started work is never re-planned
- Unpaid holds never enter the kitchen's plan; they are used only in the catering capacity check

### Other figures on the kitchen dashboard

- Unpaid holds: a count of portions in live, unpaid holds, labelled as not paid. It is a count, not a statistical estimate.
- Average preparation time: the arithmetic mean of recorded preparing-to-ready times, labelled with the number of orders.
- Smart Slots: threshold labels on pickup windows from their counters.

### Not built

- Forecasting of walk-in demand (a production_logs table exists for measured counts, but nothing reads or writes it yet)
- Ready stock as a live input (the planner supports it; production always passes none)
- Cross-dish batching and planner-aware pickup-time recommendations
- Any AI model call; the ENABLE_AI, ENABLE_FORECAST and GEMINI_API_KEY settings exist and are off

### Worked example

From the test fixture: 24 paid portions of one dish due at 12:15, a 15-minute preparation time, 12-portion batches and a 5-minute packing buffer give two non-overlapping 12-portion batches finishing by 12:10. Planned again at 11:50, only one batch fits, and exactly 12 portions are flagged at risk with the shortfall.

Code: [`src/modules/planning/planner.ts`](../src/modules/planning/planner.ts), [`src/modules/planning/index.ts`](../src/modules/planning/index.ts), [`src/modules/events/capacity.ts`](../src/modules/events/capacity.ts), [`src/components/marketing/planner-playground.tsx`](../src/components/marketing/planner-playground.tsx).
