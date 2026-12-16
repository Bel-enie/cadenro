<!-- Source: PROJECT_MANIFEST.json. Edit the manifest, then run npm run docs:generate; npm run docs:check fails while this file is out of date. -->

# Cadenro: Demand meets intelligence.

Campus food you pay for ahead and collect on time, cooked from demand that has actually been paid for.

[Live app](https://cadenro.vercel.app) · [Why we built Cadenro](https://cadenro.vercel.app/project) · [README](README.md) · [Architecture](ARCHITECTURE.md)

A lecture runs over. The next one starts soon, somewhere else on campus, and a student has a short break to find something to eat. The nearest kitchen already has a long queue, and nothing tells them whether the dish they want will still be there when they reach the front.

Earlier that morning, the kitchen had to decide how much to cook. It had no orders to go on, only yesterday's sales and experience. If it cooks too little, students walk away hungry. If it cooks too much, the food and the money spent on it are wasted.

Cadenro gives both of them something firmer than a guess. The student pays ahead for a plate and a pickup time. The kitchen cooks from payments that Cadenro has checked with Novac, and the student collects with a code that works once.

## Cadenro in 30 seconds

**Students**

- Reserve a plate and a pickup time between lectures
- Pay through Novac; the order counts once Cadenro has verified the payment
- Collect with a pickup code that works once

**Kitchens**

- Cook from verified, paid demand, kept apart from unpaid holds
- Follow a cooking plan with batch start times for each station
- Set how many pickups each window can take

**Event organisers**

- Ask a kitchen for a quotation for bulk meals
- Message the kitchen on the enquiry
- Accept the quotation and pay through Novac to confirm the booking

## What Cadenro is

Cadenro is a campus food pre-order system built for Obafemi Awolowo University. A student reserves a meal and a pickup time from one campus kitchen, pays through Novac, and collects the meal with a pickup code that works once. The kitchen cooks from a plan built only from payments Cadenro has verified with Novac itself.

The idea is the connection. A reservation becomes a verified financial commitment, the commitment becomes confirmed demand, and confirmed demand becomes the kitchen's batches, start times and pickup handovers. Single meals and catering bookings for events travel the same path and land in the same plan.

The build is deployed and testable today in Novac test mode with sample kitchens. One command, npm run judge, runs the typecheck, the lint and every automated test, then checks each technical claim against the tests that prove it. No pilot has run, so we claim no outcome: no waste reduction, no time saved and no user count.

**Mission.** Help campus kitchens cook what students have actually paid for, and let students collect it when they said they would.

**Vision.** Campus food that is ordered ahead and cooked to confirmed demand, so fewer plates are wasted, fewer students find their meal sold out and the queue stops eating the break. Measured, not assumed.

### Where it stands today

- Deployed at https://cadenro.vercel.app on Vercel with a Neon PostgreSQL database
- Payments run through Novac in test mode: no real money has moved
- The kitchens, menus, prices and reviews on the site are sample data for the demonstration
- No pilot with a real kitchen or real students has run yet

The specification documents in docs/ (PRD, TRD, research and the master brief) are the original baseline and keep the earlier working name Demanova and the earlier team name Outlier; the product is Cadenro and the team is Offscript.

## Who builds it

Cadenro is built by Team Offscript for [Builders Jam 2026](https://build.gdgoau.com/), hosted by GDG and Novac on Campus OAU: Eniola Akingbade (team lead), Jayeoba Victor and David Adedeji.

Cadenro started on campus. The team lead, Eniola Akingbade, is a student at Obafemi Awolowo University, so the problem described here is one the team sees from the inside rather than from a brief.

## The problem

On campus, demand for food arrives in spikes: in the short break between lectures, and in the evening when students are back at the hostels. Everyone arrives at once, the queue is longest exactly when students want to eat, and the meal they came for may already be gone. Kitchens have no orders in advance, so they decide how much to cook from experience. Cook too little and they sell out and turn students away; cook too much and the food and the money it cost are wasted.

### Why we chose it

- It happens every day, to almost every student who buys food on campus, and to every kitchen that serves them.
- It has three sides that software can connect but that are usually handled separately: the student's time, the kitchen's cooking decisions, and the money in between.
- A verified payment is the strongest demand signal a kitchen can get. The challenge asked for a real campus problem solved with the Novac Payment API, and in this problem the payment is not a checkout bolted on at the end: it is the input the kitchen plans from.

### Why it matters at OAU

- OAU is a large residential campus. Meal times are set by the lecture timetable during the day and by hostel life at night, so many students want food at the same moments.
- Campus kitchens are small operators. A wrong guess about quantity is lost money or lost sales for them, not a rounding error.
- Demand moves with the campus calendar. In December 2025, OAU Peeps News Agency reported campus vendors losing sales during convocation, and one vendor said they now cook less each day to avoid waste. That is one news report, not a survey, but it is the kind of swing a kitchen cannot see coming without orders in advance.

### What students run into

- **Everyone is free at once.** The break between lectures and the evening at the hostels concentrate demand into short windows, so the queue is longest when time is shortest.
- **Sold out after the wait.** A student held up by a late lecture, or ordering late at night, can queue and still find the dish gone.
- **No way to hold a plate.** Without a reservation, nothing keeps a meal for a student before they arrive.
- **Paying ahead is informal.** Paying a vendor ahead by transfer depends on someone confirming it by hand, and it is not tied to a pickup time.

### What kitchens run into

- **Cooking from a guess.** With no orders in advance, the quantity to cook is an estimate: too little sells out, too much is wasted.
- **Demand that swings.** Events such as convocation change who is on campus and what sells.
- **Checking payments by hand.** Confirming informal transfers takes time at the busiest moment and is easy to get wrong.
- **Catering by chat.** Requests for event food arrive as messages, with no structured quotation and no check that the kitchen can cook it in time alongside its other orders.

> These pain points come from everyday life at OAU, where the team lead studies, and from the sources below. We have not yet run structured interviews or a survey; the questions we would ask are in docs/RESEARCH.md, section 7. The team has visited one food seller, Peter, to show him Cadenro: one conversation, not a partnership or a pilot.

The research behind the problem, who Cadenro is for and how we will measure its effect: [docs/CAMPUS_IMPACT.md](docs/CAMPUS_IMPACT.md).

## What we built

Cadenro is one system for the whole path from a student's reservation to the moment the food changes hands. The student reserves portions and a pickup time, pays through Novac, and collects with a single-use code. The kitchen sees verified demand, gets a cooking plan from it, moves orders through preparing and ready, and confirms each handover. Support sees every payment that does not match its order.

> Cadenro connects student food reservations, verified financial commitments and kitchen production decisions within one campus commerce system.

### For students

- A plate and a pickup time that are actually held for you
- Paid only when the payment is confirmed, never on a guess
- A ready notification and a one-time pickup code

### For kitchens

- Paid demand, separated from unpaid holds
- A cooking plan with start times and an honest shortfall
- Catering quotations checked against the kitchen's real capacity
- A ledger that reconciles every verified payment with the provider's reference

The central idea in depth, and how the cooking plan is made: [docs/INNOVATION.md](docs/INNOVATION.md).

## What it does

### Student ordering and reservation

*Status: implemented.* Browse published kitchens, build a one-kitchen cart, choose a pickup window with room, and reserve portions and the place in one atomic hold.

- Prices and totals are quoted by the server; prices sent by the browser are ignored.
- A hold lasts 10 minutes (HOLD_TTL_SECONDS, default 600) on the database clock, with up to 20 portions per meal order.
- A cart saved against an older menu version is re-quoted; a changed price is never applied without the student accepting it.
- Smart Slots label windows that are filling (at most a quarter of places left, minimum two) and suggest the earliest window that is not.

Code: [`src/modules/reservations/index.ts`](src/modules/reservations/index.ts), [`src/modules/catalog`](src/modules/catalog), [`src/lib/smart-slots.ts`](src/lib/smart-slots.ts), [`src/app/app/cart`](src/app/app/cart), [`src/app/app/checkout`](src/app/app/checkout).

### Kitchen management and operations

*Status: implemented.* An overview of paid demand and unpaid holds, an orders board, a kitchen board with versioned preparing and ready transitions, the cooking plan, a pickup desk, menus, service days and pickup windows, staff roles and a transactions ledger with CSV export.

- Paid figures and unpaid holds are always shown apart; unpaid holds are labelled as not paid.
- Average preparation time is the mean of recorded preparing-to-ready times, labelled with the number of orders it covers.
- Kitchen roles are OWNER, MANAGER, KITCHEN and PICKUP; managers quote events and approve plans, kitchen staff cook, pickup staff hand over.
- The ledger CSV is safe against formula injection and capped at 500 rows per export.

Code: [`src/app/vendor`](src/app/vendor), [`src/modules/analytics/index.ts`](src/modules/analytics/index.ts), [`src/modules/orders/board.ts`](src/modules/orders/board.ts), [`src/modules/fulfilment/index.ts`](src/modules/fulfilment/index.ts).

### Events, catering, messaging and quotations

*Status: implemented.* A customer sends a kitchen an enquiry (title, date up to 90 days ahead, 10 to 1,000 guests, optional budget and dishes). Both sides talk in a thread on the enquiry. The kitchen sends a versioned quotation from its own dishes and pickup windows; a revision supersedes the previous one and only the latest can be accepted. Accepting holds the kitchen's time for 30 minutes and opens the ordinary Novac checkout.

- A quotation is refused if the planner says the kitchen cannot cook it in time, and the kitchen is told why.
- Two organisers accepting events that only fit one at a time: exactly one gets the kitchen's time.
- Messages are stored per enquiry, readable only by the customer and the kitchen's owners and managers, limited to 20 per minute per person; the page refreshes every 5 seconds while open.
- Full payment only, one kitchen and one collection window per event; no deposits, delivery or attachments.

Code: [`src/modules/events/index.ts`](src/modules/events/index.ts), [`src/modules/events/capacity.ts`](src/modules/events/capacity.ts), [`src/modules/events/messages.ts`](src/modules/events/messages.ts), [`db/migrations/0006_events.sql`](db/migrations/0006_events.sql), [`src/app/app/events`](src/app/app/events), [`src/app/vendor/events`](src/app/vendor/events).

### Demand intelligence and production planning

*Status: implemented.* A deterministic production planner turns verified demand into batches with start times per station, and reports the exact shortfall when paid orders cannot all be ready in time. There is no machine learning and no forecasting in the build.

- The algorithm, what it guarantees and a worked example are in docs/INNOVATION.md; where it sits in the system is drawn in ARCHITECTURE.md.
- Approving a plan records its input hash, so the approval no longer matches once the inputs change. This staleness check is exercised in the interface but has no automated test yet (T26 is partial).

Code: [`src/modules/planning/planner.ts`](src/modules/planning/planner.ts), [`src/modules/planning/index.ts`](src/modules/planning/index.ts), [`src/app/vendor/planner`](src/app/vendor/planner).

### Novac payment integration

*Status: implemented in Novac test mode.* Hosted checkout through Novac's documented initiate call, and server-side verification through Novac's documented verify call. Live mode is locked.

- The calls, the verification rules and what happens when a payment goes wrong are in docs/TECHNICAL_EVIDENCE.md; the redacted sandbox evidence is in docs/NOVAC_INTEGRATION.md.

Code: [`src/modules/payments/novac-provider.ts`](src/modules/payments/novac-provider.ts), [`src/modules/payments/checkout.ts`](src/modules/payments/checkout.ts), [`src/modules/payments/verify.ts`](src/modules/payments/verify.ts), [`src/modules/payments/webhook.ts`](src/modules/payments/webhook.ts), [`docs/NOVAC_INTEGRATION.md`](docs/NOVAC_INTEGRATION.md).

### Order lifecycle and pickup verification

*Status: implemented.* Orders keep four independent states: payment, allocation, fulfilment and refund. Ready issues a signed pickup code (a QR payload and a 10-character typed code); staff validate, preview and confirm the handover once.

- QR payload: token id, expiry, key version and an HMAC-SHA256 signature with PICKUP_SIGNING_SECRET. It carries no personal data.
- The typed code is stored only as a keyed hash; codes expire 30 minutes from issue or at the end of the pickup window plus its grace period, whichever is later.
- Redemption locks the order and the token and succeeds only if the code is unredeemed and unrevoked; the database allows one successful collection per order.
- Scanning is rate limited per staff member and per kitchen; a no-show stays paid and cannot be collected.

Code: [`src/modules/fulfilment/tokens.ts`](src/modules/fulfilment/tokens.ts), [`src/modules/fulfilment/index.ts`](src/modules/fulfilment/index.ts), [`src/app/vendor/pickup`](src/app/vendor/pickup).

### Notifications

*Status: implemented, in-app only.* Durable in-app notifications with unread counts. Kitchen notifications go through a transactional outbox with retries and deduplication.

- No email, SMS, push or websockets; pages poll every few seconds where it matters (payment confirmation, event threads, kitchen boards).

Code: [`src/modules/notifications/index.ts`](src/modules/notifications/index.ts), [`src/modules/jobs/index.ts`](src/modules/jobs/index.ts).

### Reviews

*Status: implemented.* Only a student who collected an order can rate it, once; the public list shows first names only.

- Reviews on the live site come from seeded orders on the two invented kitchens. There is no moderation or reporting yet.

Code: [`db/migrations/0005_order_reviews.sql`](db/migrations/0005_order_reviews.sql), [`src/modules/reviews/index.ts`](src/modules/reviews/index.ts).

### Support and administration

*Status: implemented.* A case queue for payment and fulfilment exceptions, an append-only audit log, recorded refunds with evidence, vendor approval and a system health page.

- Refunds are recorded by support after they are made with the provider; Cadenro does not call a refund API.

Code: [`src/app/admin`](src/app/admin), [`src/modules/support/index.ts`](src/modules/support/index.ts).

## Experience

### Interface

- Food-first public site and three workspaces (student, kitchen, admin) with one design system: a warm palette, a display serif for headings and original dish illustrations.
- Every state the student can be in is spelled out: holding, checking payment, paid, preparing, ready, collected, cancelled, with what to do next.
- Unpaid holds and paid figures are never mixed on the kitchen's screens.

### Accessibility

- A skip link, semantic landmarks, labelled form fields and visible focus styles.
- Motion respects the reduced-motion setting on animated elements.
- Not yet audited: keyboard focus order across every page, reduced-motion behaviour end to end, and screen readers on real devices.

### Mobile

- Student pages are designed phone-first; the kitchen board and pickup desk work on a phone or tablet at the counter.
- Checked with headless Chrome at 1440, 1024, 768 and 390 pixels wide; not yet on real phones.

### Reliability

- Correctness is decided in database transactions, so a lost request, a retry or a crashed job cannot double-sell, double-charge or double-collect.
- Measured on 12 December 2026 from Nigeria: about 2.8 seconds for the first request after an idle period (a serverless cold start) and about 1 second for the next ones, of which the server's own work was around 10 ms.
- Production verify calls to Novac took about 1 second each when six were sent at once.

## Business model

> Hypothesis, not validated with kitchens.

- Proposed: a 3% fee to kitchens on each order verified with Novac, for example ₦54 on a ₦1,800 meal and ₦4,800 on a ₦160,000 event booking. These are illustrative numbers, not validated pricing: the fee is ₦0 today and nobody has been charged. As built, the code's platform fee (PLATFORM_FEE_KOBO) is shown as its own line at checkout and added to the student's total, so who finally carries it is still open for the pilot.
- Catering bookings carry larger order values and could carry a separate fee.
- Later, Novac split payments could pay each kitchen its share directly at payment time (evaluated, not enabled).

### Sustainability

- The whole product is one Next.js application and one PostgreSQL database, so running costs stay small while volume is small.
- Kitchens need no hardware beyond a phone or tablet; codes can be typed when a camera is not available.

### Getting started on campus

- Pilot with one campus kitchen: 10 to 20 students and about 20 orders, measuring prepared, collected and leftover portions.
- Switch to live payments only after Novac approves the merchant account.
- Then onboard more kitchens on the campus.

### Scaling

- The data model is already multi-kitchen: every menu, window, order and ledger entry belongs to a kitchen, and staff roles are per kitchen.
- All of Nigeria is on West Africa Time, so the time handling works at any Nigerian university as built.
- Serving several universities would need a campus entity to group kitchens, per-campus onboarding and support, split payments to settle kitchens directly, a scheduler that runs background jobs more often than once a day, and notifications beyond in-app.
- We have not load-tested the system; capacity claims will come from measurement.

## What comes next

Nothing in this list is built. *Planned* means we intend to build it; *evaluated* means we looked at it and decided when it would be worth building.

- **Pilot with one kitchen** (planned). Real menus with permission, consenting testers and measured outcomes.
- **Live Novac payments** (planned). As soon as live payments are available to Cadenro (after Novac's merchant approval), with the live-mode gates already in place.
- **Forecasting from measured data** (planned). Walk-in demand estimates from recorded production logs, always shown apart from paid demand and never cooked against silently.
- **Planner-aware pickup suggestions** (planned). Suggest pickup times the kitchen can actually cook for.
- **Split payments to kitchens** (evaluated). Settle each kitchen's share directly once refunds and reversals have a tested path.
- **Notifications beyond the app** (planned). SMS, WhatsApp or push for ready orders.
- **Several campuses** (planned). A campus entity, per-campus onboarding and support.

## Limitations

| Area | Limitation | What we do about it |
|---|---|---|
| Payments | Novac runs in test mode only, because live payments were not available to the team in time; no real money has moved. | Live mode is built and locked behind pilot data, live keys, an explicit opt-in and merchant approval. The team will switch it on as soon as live payments are available. |
| Payments | Only Novac's test-mode webhook is set up; the first one reached the production URL on 15 December 2026. There are no live keys, so there is no live webhook, and Novac's webhooks are unsigned. | A webhook only prompts Cadenro's own check with Novac; the return page and the background poller verify payments without it. |
| Payments | Novac's test environment cannot produce a declined payment; its failure test card is charged successfully. | Failed, abandoned and reversed payments are tested against Novac's documented responses with a stubbed HTTP layer. |
| Evidence | The kitchens, menus, prices and reviews on the live site are sample data, and no pilot has run. | A line on every public page says so; a pilot measurement plan is written down. |
| Operations | There is no resident background worker; on the current plan the cron runs once a day. | Live traffic runs jobs at most every 20 seconds per instance, and correctness is decided in transactions, not by jobs. |
| Planner | No forecasting; ready stock is not yet an input; the plan-approval staleness logic has no automated test. | The plan uses paid demand only and says so; forecasting waits for measured data. |
| Events | Full payment only, one kitchen and one collection per event; the 60-day quotation window is enforced in the interface, not on the server; no live chat push or attachments. | The planner's capacity check runs again under a lock when a quotation is accepted, which is the binding check. |
| Accounts | No password reset or email verification, and an email that already has a password account cannot also sign in with Google. | Sessions are opaque, hashed and revocable; Continue with Google gives a way in without a password. |
| Notifications | In-app only. | Pages that need it poll for changes. |
| Accessibility | Checked with headless Chrome at four widths; no full keyboard, screen-reader or real-device audit yet. | Listed for the pilot. |
| Support | Support is the team lead's own email inbox, with no ticketing and no agreed response time. | A shared support channel and response times are agreed with kitchens before any pilot. |

The full list: [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md).

## Last verified

Last checked on 2026-12-16. Checked against the code at commit 4804cce (homepage reviews with stars, pilot readiness on /project, feedback name correction) on 16 December 2026. GitHub Actions runs the same judge on every push: at 4804cce (run 49694498679), all 20 gates and 238 of 238 tests. Each run below names its own date and commit.

- **Local run** (2026-12-16, commit `4804cce`): `npm run judge`. All 20 gates passed: typecheck, lint, 238 of 238 tests, and all 17 claims. Recorded in [JUDGE.md](JUDGE.md).
- **Hosted run** (2026-12-12, commit `e3fd269`): `npm run e2e:smoke against https://cadenro.vercel.app`. 81 of 81 checks passed in Novac test mode, with a card payment made with Novac's documented test card; 2 checks that need the payment simulator were skipped. Recorded in [docs/test-report.md](docs/test-report.md).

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

Every technical claim with the tests that prove it: [docs/TECHNICAL_EVIDENCE.md](docs/TECHNICAL_EVIDENCE.md). The judging criteria, rule by rule: [docs/HACKATHON_REQUIREMENTS.md](docs/HACKATHON_REQUIREMENTS.md).

## References

### Public resources

- <https://cadenro.vercel.app>: The live app
- <https://cadenro.vercel.app/project>: Why we built Cadenro: the project overview
- <https://cadenro.vercel.app/project.json>: PROJECT_MANIFEST.json, the source of these documents, served as JSON
- <https://cadenro.vercel.app/llms.txt>: A short Markdown guide to Cadenro for automated readers
- <https://cadenro.vercel.app/llms-full.txt>: The full project documentation as plain text
- <https://cadenro.vercel.app/how-it-works>: How ordering, payment and pickup work, for students
- <https://cadenro.vercel.app/for-vendors>: Kitchen tools, with the planner preview

### Documents in the repository

- [README.md](README.md): The entry point: what Cadenro is, the claims and their proof, setup and commands
- [PROJECT.md](PROJECT.md): The full project story, built from PROJECT_MANIFEST.json
- [ARCHITECTURE.md](ARCHITECTURE.md): System design with diagrams: modules, data model, payment and planning flows
- [JUDGE.md](JUDGE.md): A three-minute walkthrough on the live app and a real npm run judge run
- [docs/HACKATHON_REQUIREMENTS.md](docs/HACKATHON_REQUIREMENTS.md): Cadenro against each judging criterion, eligibility rule and submission item
- [docs/TECHNICAL_EVIDENCE.md](docs/TECHNICAL_EVIDENCE.md): Every technical claim with its source files and tests
- [docs/CAMPUS_IMPACT.md](docs/CAMPUS_IMPACT.md): The campus problem, the evidence and its limits, and the measurement plan
- [docs/INNOVATION.md](docs/INNOVATION.md): What is new in the approach, and what is not built
- [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md): The two-browser demo script and every test account
- [docs/NOVAC_INTEGRATION.md](docs/NOVAC_INTEGRATION.md): The Novac calls, modes, redacted sandbox evidence and the audit against Novac's documentation
- [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md): What this build does not do or has not proven
- [docs/test-report.md](docs/test-report.md): Every command that was run, with its result
- [docs/DECISIONS.md](docs/DECISIONS.md): Dated engineering decisions
- [docs/RESEARCH.md](docs/RESEARCH.md): The research behind the problem and its limits
- [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md): What is done, with evidence, and what is blocked or deferred
