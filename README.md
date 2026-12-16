# Cadenro

**Demand meets intelligence.** Campus food you pay for ahead and collect on time.

A student picks dishes from one campus kitchen, chooses a pickup time that still has room, and pays through **Novac**. The order counts as paid only when Cadenro has asked Novac itself; the browser's word is never enough. Paid orders become the kitchen's cooking plan. The kitchen marks each order cooking, then ready. The student collects it with a pickup code that works once, at that kitchen only. Both sides then see the same completed handover and the same ledger row.

**[Live app](https://cadenro.vercel.app)** · [Demo video (2:30)](https://drive.google.com/file/d/1NAEJYxOtpVMAlJ-XCk6kiaGbswr6VMmY/view) ([file in repo](docs/media/cadenro-demo.mp4)) · [Why we built Cadenro](https://cadenro.vercel.app/project) · [Project overview](PROJECT.md) · [Architecture](ARCHITECTURE.md) · [Judge in 3 minutes](JUDGE.md) · [Demo script](docs/DEMO_GUIDE.md) · [Novac integration](docs/NOVAC_INTEGRATION.md) · [Decisions](docs/DECISIONS.md) · [Known limitations](docs/KNOWN_LIMITATIONS.md) · Run the proof: `npm run judge`

[![judge](https://github.com/Bel-enie/cadenro/actions/workflows/judge.yml/badge.svg)](https://github.com/Bel-enie/cadenro/actions/workflows/judge.yml)

Built by **Team Offscript** (Eniola Akingbade, team lead and an OAU student; Jayeoba Victor; David Adedeji) for the GDG OAU Builders Jam 2026. The specification documents in `docs/` use the working name "Demanova". Payments run in **Novac test mode**: no real money has moved. Live payments were not available to the team in time; we will switch them on as soon as they are.

## Claims, and where each one is proved

<!-- claims:start (from PROJECT_MANIFEST.json; npm run docs:generate) -->
| Claim | Proof |
|---|---|
| Nothing is oversold: two students racing for the last portion or pickup place, exactly one gets it | `tests/integration/reservations.test.ts` T03, T04 (concurrent holds on a real PostgreSQL), T05 (a multi-item hold that fails halfway rolls back everything). `tests/integration/schema.test.ts`: the database itself refuses a portion budget or a pickup counter that would go over its total or below zero |
| The server sets every price; a changed menu is re-quoted, never charged silently | T07 ignores prices and totals sent by the client; T22 in `catalog.test.ts` re-quotes a cart holding an old menu version; `tests/unit/cart-reconcile.test.ts` never applies a changed price without the student accepting it |
| An order turns paid only after Cadenro asks the payment provider itself | T09 and T10/T11 in `payments.test.ts`: one ledger entry and one allocation, even under concurrent verification. `novac.test.ts`: the order stays unpaid while Novac says pending, and a forged "successful" webhook cannot pay it. `tests/unit/milestones.test.ts`: the student's screen never shows "paid" before the server verified it |
| Wrong money is never posted silently: wrong amount, wrong merchant, foreign or reversed payments open a case | T12 (wrong amount), T12b (another merchant's account) and T17 (two payments for one order) each open a case with no silent credit. `novac.test.ts`: a success without Cadenro's nonce, a live-mode success seen by a test deployment, a reversal after verification and an unknown reference are each quarantined or ignored |
| A lost provider response or a checkout pressed in several tabs at once never leads to a second charge | T13 in `payments.test.ts`; in `novac.test.ts` the retry asks Novac about the same reference before ever creating a new one. T13b: three simultaneous checkouts for one order (same key and different keys) wait for the first create and all get the same checkout address, with one payment attempt |
| A paid order is never dropped: late payments, expiry races, stale failures and outages keep it paid | T14a (paid after the hold expired, room left: the place is taken back once), T14b (window now full: a paid-unallocated case, never sold twice), T15 (expiry racing verification), T16 (a stale failure after success changes nothing), T33 (provider outage: new checkout pauses, existing orders untouched) |
| The kitchen can only cook paid orders, and only in order: preparing, then ready | T18 in `fulfilment.test.ts`; `schema.test.ts`: PostgreSQL refuses an order marked preparing without a verified payment and an allocation |
| A pickup code works once, only at the right kitchen, and cannot be guessed or replayed | T19 (wrong kitchen refused), T20 (two simultaneous scans: one handover; a replay returns the same result), T21 (rotated, tampered and expired codes refused; guessing is rate limited), T38 (a no-show stays paid and cannot be collected) |
| One kitchen's staff cannot read or change another kitchen's menu, windows or orders | `catalog.test.ts` cross-tenant tests; T19 |
| The cooking plan is deterministic and states the exact shortfall instead of hiding it | `tests/unit/planner.test.ts`: T24 (24 portions due 12:15 → two 12-portion batches finishing by 12:10), T25 (at 11:50 only one batch fits: exactly 12 portions flagged short), the same snapshot always gives the same plan and hash, started work is never re-planned |
| An event booking counts only after its payment is verified, and only the latest quotation can be accepted | `tests/integration/events.test.ts` (10): a revised quotation replaces the old one; accepting holds the kitchen's time through the planner (an event that cannot be cooked in time is refused, with the reason); two organisers racing for the same kitchen time, exactly one gets it; the booking confirms only through the ordinary verified checkout, then goes through the planner, kitchen board and single-use pickup code; a late payment is allocated only if the event still fits, otherwise it opens a case; nobody else can read or act on an enquiry |
| Sample data refreshes for the coming days without deleting or changing any order | `tests/integration/demo-refresh.test.ts` (3): days later it adds the missing pickup days and the 24-portion planner fixture, every existing order is unchanged, a second run does nothing, and concurrent runs add the fixture once |
| Only a student who collected an order can review it, once | `tests/integration/reviews.test.ts`: not before collection, not someone else's order, not twice; the public list shows first names only |
| A wrong configuration refuses to start: no simulated payments with real data, no live money without opt-in | T37 in `tests/unit/config.test.ts`: no simulated payments with real data; no live money without pilot data, live keys and an explicit opt-in; no test key in live mode or the reverse |
| Kitchen notifications are delivered once, even when a handler crashes and retries | T30 in `fulfilment.test.ts`: the outbox retries without duplicating; `vendor-notifications.test.ts`: the kitchen's notification bell |
| The audit log is append-only | `schema.test.ts`: PostgreSQL refuses any update or delete |
| The public description matches the code: every file and test it cites exists, the documents and public routes built from it are current, and its structured data claims no ratings, prices or user numbers | `tests/unit/project-docs.test.ts` checks `PROJECT_MANIFEST.json` against its schema, that every file it names exists, that each claim's tests are still there with matching titles, that the generated documents are current and that every relative Markdown link in the repository resolves. `tests/unit/project-routes.test.ts` checks that /project.json, /llms.txt and /llms-full.txt serve exactly that, and that the planner example on /project still says what the manifest says. `tests/unit/discoverability.test.ts` checks the Schema.org data, the sitemap and robots.txt |
| Novac test payments work end to end on the live app | After each deploy, `npm run e2e:smoke` is run against https://cadenro.vercel.app: a fresh payment with Novac's documented test card is verified, cooked, collected once and written to the ledger, and a second checkout left unpaid must stay unpaid. (Before 12 December the run entered no card, so its references are not payment evidence.) Each run's reference is in `docs/test-report.md`; the evidence and the integration contract are in `docs/NOVAC_INTEGRATION.md` |
<!-- claims:end -->

`npm run judge` runs the typecheck, the lint and every test once, then prints each claim above with ✓ only if every test it names ran and passed. A renamed or deleted test fails its claim instead of passing it silently. The output of a real run is in [JUDGE.md](JUDGE.md), and GitHub Actions runs the same judge on every push to `main` ([workflow](.github/workflows/judge.yml)). The claims and the tests behind each one are written once, in [PROJECT_MANIFEST.json](PROJECT_MANIFEST.json); this table, the judge and [docs/TECHNICAL_EVIDENCE.md](docs/TECHNICAL_EVIDENCE.md) all read them from there.

## How an order moves

```
Student    picks dishes from one kitchen and a pickup time with room
  ↓  createHold: one transaction locks the portion budgets and the pickup slot in a fixed order
Held       capacity counted for 10 minutes, nothing charged
  ↓  startCheckout: a Novac checkout under a unique reference, created outside any database transaction
Novac      the student pays on Novac's hosted page (test cards in test mode)
  ↓  verifyAttempt: Cadenro asks Novac; reference, nonce, amount, currency and merchant must all match
Paid       the hold becomes an allocation exactly once, with one ledger entry
  ↓  planner: paid demand → batches per station, and the exact shortfall when it cannot all be ready in time
Kitchen    preparing → ready; the student gets a stored notification and a signed pickup code
  ↓  redeemPickupCode: that kitchen's pickup staff, one transaction, once
Collected  both accounts show the handover; the ledger row reconciles
  ↓
Review     the student may rate the order once
```

**Events and catering** use the same path. A customer sends a kitchen an enquiry (date, guests, dishes), and they talk it through in a thread on the enquiry. The kitchen sends a versioned quotation; a revision replaces the older one, and only the latest can be accepted. Before a quotation is sent, and again when it is accepted, the planner checks that the kitchen can cook it in time alongside its paid orders. Accepting holds the kitchen's time for 30 minutes and opens the ordinary checkout; the booking counts only after Cadenro has verified the payment with Novac. From then on it is an order like any other: in the plan, on the kitchen board, collected with one pickup code. Full payment only; no deposits.

An order keeps four states apart, each in its own column with a database check: **payment** (unpaid, pending, verified), **allocation** (held, allocated, released, exception), **fulfilment** (preparing, ready, collected, no-show) and **refund**. Being paid and being cooked are never the same fact.

## What happens when a payment goes wrong

| Situation | What Cadenro does | Test |
|---|---|---|
| The browser comes back from checkout, but Novac still says pending | The order stays unpaid; the poller keeps asking Novac | `novac.test.ts` |
| A "successful" webhook arrives | It only triggers Cadenro's own check with Novac. Novac's webhooks are unsigned, so they are never evidence | `novac.test.ts` |
| The amount paid is not the amount owed | Recorded as unmatched money with a case for support; the order stays unpaid | T12 |
| The money went to another merchant account | Quarantined, no ledger credit | T12b |
| Paid after the hold expired, and the window still has room | The place is taken back, exactly once | T14a |
| Paid after the hold expired, and the window is now full | A paid-unallocated case for support. The place is never sold twice and the payment is never lost | T14b |
| Two successful payments for one order | Both recorded, one allocation, one excess-payment case | T17 |
| Novac's response to "create checkout" is lost | The attempt is marked uncertain; the retry asks Novac about the same reference first. No second charge | T13 |
| Checkout pressed in two tabs at the same moment | The second request waits for the first to finish creating the checkout and gets the same address; one payment attempt | T13b |
| Novac is down | New checkout pauses with a reason; existing orders and pending attempts are untouched | T33 |
| A payment is reversed after verification | A case is opened and nothing changes silently | `novac.test.ts` |

## Can I break it?

Try it on the [live app](https://cadenro.vercel.app) with the test accounts listed on the sign-in page. [JUDGE.md](JUDGE.md) has the steps. The three kitchen accounts can open every sample kitchen, so an order placed at any of them can be followed to pickup.

- **Collect the same order twice.** The second scan is refused as already collected (T20).
- **Scan an order at the wrong kitchen.** It is refused as an invalid code (T19).
- **Guess pickup codes.** Codes are signed and expire, and guessing is rate limited (T21).
- **Race a friend for the last portion.** One of you gets it; the other is told it is gone, and nothing is charged (T03, T04).
- **Close the payment tab, or come back without paying.** The order never turns paid on the browser's word.

Tried it? [Tell us what you think](https://cadenro.vercel.app/feedback). The form needs no account, and the team reads every answer. Answers whose authors agreed to be quoted can appear on [/project](https://cadenro.vercel.app/project), first name only.

## Try it locally

Node 22 or later. No Docker: a real PostgreSQL runs from `embedded-postgres`.

```bash
npm install
npm run judge            # every claim above: typecheck, lint, all tests; offline, no credential
cp .env.example .env     # names only; see the table below
npm run db:start         # a local PostgreSQL in .data/pg (leave it running)
npm run db:migrate && npm run db:seed
npm run dev              # http://localhost:3000
```

With no Novac keys, use `PAYMENT_MODE=mock`. Checkout then opens Cadenro's own payment simulator, which is clearly marked and moves no money. It is not evidence of the Novac integration.

| Command | What it runs |
|---|---|
| `npm run judge` | Typecheck, lint and every test, then each claim with ✓ or ✕ |
| `npm test` | Unit tests: planner, config, money and time, Novac adapter, order board, Smart Slots |
| `npm run test:integration` | Integration tests on a disposable real PostgreSQL: concurrency, payments, Novac, fulfilment, catalog, reviews, events, sample-data refresh |
| `npm run e2e:smoke` | The whole student → kitchen → pickup journey over HTTP against a running server (`APP_URL`); in Novac test mode it makes a real test payment |
| `npm run novac:check` | One checkout and verification against Novac's test environment |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` |
| `npm run build` then `npm start` | Production build and server |
| `npm run qa` | Lint, typecheck, all tests and the build |
| `npm run demo:reset` | Rebuild the demo kitchens, keeping accounts and sign-ins; refuses real data and live payments |
| `npm run demo:refresh` | Add the coming days' pickup times and the planner fixture to the demo kitchens, without deleting or changing any order (also run by the daily job, each deploy and, at most every 10 minutes, by live traffic) |
| `npm run jobs:run` | One pass of hold expiry, payment polling, notification dispatch and no-show flagging |
| `npm run staff:grant -- <email> [ADMIN\|SUPPORT]` | Give a team member's existing account a staff role, so they can read every feedback response and work the case queue; refuses sample accounts |
| `npm run docs:generate` / `npm run docs:check` | Rebuild the documents that come from `PROJECT_MANIFEST.json` / check that they, and the manifest's file and test references, still match the code |

Environment variable names (values never go in the repository):

| Name | Purpose |
|---|---|
| `APP_URL`, `APP_ENV` | Public origin (used by the same-origin check) and `development` / `test` / `production` |
| `DATA_MODE` | `demo` (seeded kitchens) or `pilot` (real kitchens only) |
| `PAYMENT_MODE` | `mock` (demo data only, simulated) · `novac_sandbox` (Novac test environment) · `novac_live` (needs pilot data, live keys and `ENABLE_LIVE_CHECKOUT=true`) |
| `DATABASE_URL` | PostgreSQL connection string (`npm run db:start` prints a local one) |
| `PICKUP_SIGNING_SECRET`, `JOB_AUTH_SECRET` | At least 32 random characters each, different from each other |
| `HOLD_TTL_SECONDS`, `PLATFORM_FEE_KOBO` | Hold lifetime (default 600) and disclosed fee (default 0) |
| `NOVAC_PUBLIC_KEY`, `NOVAC_SECRET_KEY` | Novac keys, server-side only. Optional: `NOVAC_API_BASE_URL`, `NOVAC_WEBHOOK_ALLOWED_IPS` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional "Continue with Google"; off unless both are set |
| `GRANT_ADMIN_EMAILS` | Optional: team emails to make ADMIN at deploy time, only if that account signed in with Google |
| `ENABLE_LIVE_CHECKOUT`, `ENABLE_AI`, `ENABLE_FORECAST`, `GEMINI_API_KEY` | Live-payment opt-in and features not yet built; all off |

Unsafe combinations stop the app at boot, for example simulated payments with pilot data, or a test key in live mode.

## Documentation

Start with [PROJECT.md](PROJECT.md) for the whole story, or with the page [Why we built Cadenro](https://cadenro.vercel.app/project). Everything the project says about itself is kept in one file, [PROJECT_MANIFEST.json](PROJECT_MANIFEST.json); the documents marked *from the manifest* are rebuilt from it, and `npm run docs:check` fails when they drift.

| Document | What it answers |
|---|---|
| [PROJECT.md](PROJECT.md) | The problem, what we built, what it does, the business model, what comes next and the limits (*from the manifest*) |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System design with diagrams: modules, the four order states, payment verification, the planner, events, the data model |
| [docs/HACKATHON_REQUIREMENTS.md](docs/HACKATHON_REQUIREMENTS.md) | Each judging criterion, eligibility rule and submission item, with the evidence for it (*from the manifest*) |
| [docs/TECHNICAL_EVIDENCE.md](docs/TECHNICAL_EVIDENCE.md) | Every technical claim with its tests and code; payments, concurrency, integrity and access control (*from the manifest*) |
| [docs/CAMPUS_IMPACT.md](docs/CAMPUS_IMPACT.md) | The campus problem, the research and its limits, who it is for, and how impact will be measured (*from the manifest*) |
| [docs/INNOVATION.md](docs/INNOVATION.md) | The central idea, how the cooking plan is made, and what is not built (*from the manifest*) |
| [JUDGE.md](JUDGE.md) | The three-minute walkthrough on the live app, and a real `npm run judge` run |
| [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) | The two-browser demo script, every test account, and the seeded scenario |
| [docs/NOVAC_INTEGRATION.md](docs/NOVAC_INTEGRATION.md) | The Novac calls Cadenro makes and why, the Novac features it leaves out (refunds, virtual accounts, transfers, split payment) and why, the modes, the redacted sandbox evidence, and rollback |
| [docs/novac-contract.md](docs/novac-contract.md) | The provider contract as documented, and what Cadenro does not rely on |
| [docs/test-report.md](docs/test-report.md) | Every command that was run, with its result, including each hosted smoke run |
| [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) | What is done (with evidence), blocked or deferred |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Dated decisions, and where the build departs from the PRD and TRD |
| [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) | What this build does not do or has not proven |
| [docs/pilot-evidence.md](docs/pilot-evidence.md) | No pilot has run; the measurement plan |
| [docs/deploy-vercel.md](docs/deploy-vercel.md) | How the live app is deployed and rebuilt |
| [docs/brand.md](docs/brand.md), [docs/photo-requests.md](docs/photo-requests.md) | The brand, and every photo in use with its status |
| [llms.txt](llms.txt) | A short linked summary for language-model tools; the site serves it at `/llms.txt`, with the full text at `/llms-full.txt` and the manifest at `/project.json` (*from the manifest*) |
| [docs/PRD.md](docs/PRD.md), [docs/TRD.md](docs/TRD.md), [docs/RESEARCH.md](docs/RESEARCH.md) | The product and technical specifications and the research behind them |

## Repository layout

```
db/migrations/   SQL schema; constraints enforce the money and capacity rules in the database itself
src/modules/     catalog, reservations, payments (Novac adapter, simulator, checkout, verify, webhook),
                 orders, fulfilment (pickup codes, scanner), planning (deterministic planner),
                 notifications, jobs (outbox), reviews, events, feedback, analytics, support, demo seed
src/app/         public site · auth · app (student) · vendor (kitchen) · admin · api/v1
src/components/  interface components
scripts/         local database, migrations, seed, demo reset, jobs, smoke journey, judge
tests/           unit and integration suites
docs/            specifications and evidence
PROJECT_MANIFEST.json  what the project says about itself, in one place; read by src/lib/project
```

## Known limitations

- **Novac test mode only.** Live payments were not available to the team in time, so no real money has moved; live mode is built, will be switched on as soon as live payments are available, and stays locked behind pilot data, live keys and an explicit opt-in. Novac's test webhook has reached production since 15 December 2026; it only prompts Cadenro's own check, and the return page and the poller verify payments without it.
- **The kitchens are a demo for the presentation.** Riverside Rice Corner and Sunrise Amala Spot are invented. The other eight use the names of Ile-Ife restaurants the team chose for the presentation, with invented menus and prices. None of them has agreed to anything or joined Cadenro; onboarding them would come first.
- **Reviews on the live app come from seeded orders** that went through the real flow: paid, cooked, and collected with the pickup code. They exist only on the two invented kitchens; the eight restaurant-named kitchens have none.
- **No pilot has run**, so no outcome is claimed: no waste reduction, no time saved, no user count.
- **Not built yet:** the display screens, multi-day and group ordering, customisation, favourites, loyalty, forecasting and the AI copilot. Notifications are in-app only. Refunds are recorded by support with evidence, not executed through an API. There are no automated payouts.
- **Photos:** where each one came from is not yet confirmed (`docs/photo-requests.md`).

The full list is in [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md).

## Team

Team Offscript, for [Builders Jam 2026](https://build.gdgoau.com/), hosted by GDG and Novac on Campus OAU:

- **Eniola Akingbade**, team lead, a student at Obafemi Awolowo University
- **Jayeoba Victor**
- **David Adedeji**

Questions or problems: the support address on the [Help page](https://cadenro.vercel.app/help).

## Built with

Next.js 16 (App Router), React 19, TypeScript in strict mode, Tailwind CSS 4, PostgreSQL through `pg` with hand-written SQL migrations, Zod, Vitest, `embedded-postgres` and lucide-react. Money is stored as whole kobo; times are stored in UTC and shown in West Africa Time.
