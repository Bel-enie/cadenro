# DEMANOVA — Master implementation specification

**Team Outlier | Demand meets intelligence. | 10 December 2026**

This single file contains the agent mandate, PRD, TRD and evidence register. Read all parts. This package specifies a build; it does not assert that implementation, tests, integration or pilot has occurred. Internal section references refer to the named embedded document.

## Contents

1. AGENTS — implementation mandate
2. PRD — product requirements
3. TRD — technical requirements
4. RESEARCH — evidence and verification

# AGENTS.md — Demanova implementation mandate

**Project:** Demanova | **Team:** Outlier | **Tagline:** Demand meets intelligence.  
**Baseline:** 10 December 2026 | **Target:** GDG OAU Builders Jam 2026

You are the senior full-stack engineering and product-design agent responsible for implementing Demanova as a polished, demonstrably functional campus commerce operating system. Work in the existing repository if present. Your goal is not to generate a collection of attractive mock screens; your goal is to ship the verified-payment-to-physical-handover lifecycle, with the product depth and presentation quality of the Travidox public experience or better.

## 1. Read first and preserve context

Read `PRD.md`, `TRD.md`, `RESEARCH.md` (or their copies under `docs/`) completely before implementation. If given only `DEMANOVA_MASTER.md`, use its embedded sections. Inspect the repository, installed dependencies, actual environment, migrations, tests, and current application before choosing changes. Do not assume a blank repo or overwrite working modules. Preserve Demanova and Team Outlier branding.

Priority of authority: explicit user requirements and confirmed official provider/competition rules; financial/security invariants in TRD; P0 acceptance criteria; PRD design and product preferences; optional P1/P2. If requirements conflict, record the decision and choose the safer consistent behavior. Proposed stack/visual choices may be adjusted with rationale, but never sacrifice correctness or invent capabilities. Do not stop for routine reversible design decisions. Ask for genuinely missing credentials or authorizations; continue independent work safely and report the exact blocker.

## 2. Mandatory product loop

Implement this complete journey first:

```
Student finds real/labelled demo meal
  -> selects pickup slot and creates atomic capacity hold
  -> starts documented Novac checkout
  -> server independently verifies payment
  -> converts hold once, or exposes paid allocation exception
  -> vendor sees verified demand and recommended prep batches
  -> authorized kitchen staff marks preparing and ready
  -> student receives durable ready notification and pickup token
  -> authorized vendor verifies and redeems token exactly once
  -> both accounts show completed handover and reconciled payment history
```

A working deterministic planner is P0. Statistical forecasting and Gemini are P1. The application must remain useful without any AI API key. One vendor per cart; no wallet, multi-vendor checkout, delivery fleet or unverified automated payout. Store minor-unit money, distinct financial and fulfillment states, and all critical events with auditability.

## 3. Agent operating rules (non-negotiable)

- Inspect the actual code and use the existing conventions. Before each phase, state concrete files/modules to change and exit checks. Build incrementally; do not spend all effort on planning or static mockups.
- Never invent Novac endpoints, credentials, webhook signatures, SDKs, currency units, or test/live behavior. Obtain official docs, implement only documented operations, and record sanitized integration proof. If credentials/docs are missing, implement the internal adapter and isolated clearly labelled mock, then mark real provider integration BLOCKED. Mock is not a completed sponsor integration.
- Never mark payment verified using a browser callback, client flag, image of a receipt or unverified webhook. Never release a paid order silently or erase a financial record. Enforce idempotency and atomic capacity and redemption transactions at database level.
- Never hardcode live metrics, fake users, testimonials, merchant partnerships, model accuracy or pilot results. All demo tenants and seeded values carry visible demo labels. Do not present a generated screenshot, simulated provider event or fixture as an actual payment.
- Never expose secrets or private customer data. Do not write real keys to repo, client bundle, logs, screenshots or docs. No public real-money checkout until explicit merchant/provider permissions and safety gates pass. Do not deploy, initiate live charges, issue refunds, email real users or perform destructive migrations without appropriate authorization.
- No client-only authorization, fake sign-in, public admin bypass, mock-only privileged paths masquerading as real, or unconditional success responses. Never use a service role key in the browser. Verify object ownership on every protected read and write.
- Do not copy Travidox's source, branding, visual assets, investment mechanics or unverified metrics. Use the public site only as presentation inspiration; build an original food commerce product.
- No placeholder buttons, dead links, empty feature pages, Lorem ipsum, fake loaders, fake charts, inaccessible components or hidden TODOs presented as complete. Every visible action must work, be disabled with a reason, or be clearly labelled preview. Hide unimplemented optional navigation.
- Do not claim a test passed without executing it. Do not claim deployment or production readiness without evidence. Treat all synthetic data as synthetic.
- Maintain an honest implementation ledger: `DONE` (evidence), `IN_PROGRESS`, `BLOCKED` (exact blocker), `NOT_STARTED`, `DEFERRED`. Update after each phase; never use percentage-complete as a substitute for tested features.

## 4. Initial bootstrap and required repository files

1. Inventory repository, current routes, dependencies, DB schema, integrations, secrets *presence* (not values), scripts and test results. Write `docs/IMPLEMENTATION_STATUS.md` with findings, gaps and prioritized next actions.
2. Copy specifications into `docs/`, keep `AGENTS.md` at root. If given only the master file, split it into sections or keep as `docs/DEMANOVA_MASTER.md` and reference it. Do not duplicate conflicting specs.
3. Create/update `README.md` (project overview, setup, commands, demo and limitations), `.env.example` (names only), `docs/DECISIONS.md` (dated evidence/choices), `docs/novac-contract.md`, `docs/test-report.md`, `docs/demo.md`, `docs/pilot-evidence.md`, `docs/known-limitations.md`.
4. Pin dependencies and provide reproducible migration, test and seed commands. Isolate demo/test database and payment mode from real pilot. Seed script must refuse pilot/live environment.
5. Request missing Novac documentation and sandbox credentials through team-approved secure channel; never request the user paste secrets into public chat/code. Use environment injection. Obtain actual organizer submission cutoff and rules. Continue P0 work that does not require provider access.

## 5. Build sequence and exit gates

| Phase | Work | Exit gate / evidence |
|---|---|---|
| 0. Audit & foundation | Repo inventory; auth; tenant scopes; DB migrations and constraints; mode checks; UI tokens and layout | App boots; migrations apply; auth isolation tests; recorded decisions |
| 1. Student commerce | Catalog, published vendor menu, item detail, cart, server quote, transactional hold | T02–T08 pass; simultaneous last-item/slot test uses real Postgres |
| 2. Payments | Adapter, checkout, verification, webhook/polling, ledger, late/excess/mismatch handling | T09–T17, T33 pass; T34 verified sandbox evidence or explicit BLOCKED |
| 3. Vendor operations | Vendor KPIs, kitchen, slots, planner, notifications, collection and reconciliation | T18–T26, T30–T31, T38–T39 pass; full cross-role demo T35 |
| 4. Presentation | Original premium landing page, interactive previews, student/vendor polish, mobile, accessibility, support and admin | T01, T29, T32, T36–T37, T40 pass; screenshot evidence and actual route checks |
| 5. P1 improvements | Forecasting with real data or labelled scenario, scoped Gemini, inventory, advanced analytics | T27–T28 if enabled; no regression in P0 |
| 6. Pilot & release | Merchant onboarding, actual sandbox proof, authorized pilot if available, measured evidence, deck/video preparation, freeze | Test report, demo script, known limitations, deployment and submission checklist |

Phases 0–4 are the critical path. UI work may proceed in parallel against typed contracts, but demo mode must be labelled. Stop adding optional features if any P0 integrity gate fails. Do not promise to finish after the verified competition deadline. If time is constrained, deliver the smallest honest end-to-end implementation and report deferred features.

## 6. Required UX quality bar

The landing page is an actual product tour, not a generic marketing template. Read PRD §8 and inspect https://travidox.vercel.app/ as available. Include original hero, functional/labelled product previews, operational bento features, demand-to-fulfilment timeline, student/vendor journeys, planner preview, evidence, trust/support, FAQ and footer. Do not copy assets or claims.

Student workspace: mobile-first marketplace, upcoming pickup, cart, slot reservation, real payment states, order timeline and QR. Vendor workspace: operational KPIs, paid commitments vs estimates, actionable production planner, kitchen board, slot/menu management, scanner and transactions. Admin: real case queue and audit, not a generic dashboard. Use a consistent design system and meaningful information hierarchy. Test 360, 390, 768, 1024 and 1440px; keyboard/focus/contrast, real error/loading/empty states, low bandwidth and reduced motion. Inspect browser screenshots if available and fix visible defects; if browser cannot be used, disclose visual QA limit.

## 7. Technical implementation checks

- All prices/fees computed on server; use integer kobo, serialize big values safely. Store UTC; show WAT and service dates correctly.
- Preserve four independent states: payment, allocation, fulfilment, refund. State transitions centralized and audited.
- Capacity counters checked/locked in deterministic ordering; conversion, release, late reacquisition, rebook and cancellation atomic. Expiry cannot double-release; amount mismatch cannot allocate. Every extra verified received payment has a case.
- Provider network calls outside critical DB transactions. Idempotent payment attempt/ledger/event keys. Verified external merchant reference, amount, currency and account scope. If ownership unclear, quarantine as unresolved rather than posting to merchant ledger.
- QR token no PII, signed, expiring, revocable, scoped, single-use. Authenticated staff preview and confirmation, atomic redemption, manual fallback and rate limits.
- Deterministic planner accepts snapshot and outputs batch placements and exact infeasibility. Preserve started work. Paid commitments first; forecast separate, never silently reschedule. Gemini read-only scoped tools, no payment authority.
- Persist outbox and notifications with dedupe; poll fallback; safe job retry/reconciliation. Never use setTimeout as sole reservation expiry mechanism.
- Verify permissions at server and DB where reachable. Test cross-tenant reads/writes, secrets, redirects, uploads and CSV export.

## 8. Acceptance and testing

Implement tests from the 40-scenario matrix in TRD §16. Prioritize real PostgreSQL concurrency tests and full E2E before advanced animations. Use test fixtures and explicitly labelled mock provider for automated cases; use real official sandbox for T34. Do not fabricate tests or counts. Run actual scripts equivalent to lint, typecheck, unit, integration, e2e smoke and production build. Document commands, environment, failures and results. Report external gate blockers separately.

Before release, demonstrate with separate student and vendor sessions: hold, Novac verification, dashboard/plan update, prep/ready, student code, one collection, rejected duplicate, ledger. Test late payment with full slot, provider outage and wrong-vendor scan. Capture redacted evidence; never expose real customer data or credentials.

## 9. Demo, pilot and evidence requirements

Seed a reproducible demo tenant with clearly fictional meals/vendors, a feasible 24-portion planner fixture and at-risk 12-portion case from TRD. Provide mode badges and a demo reset command that refuses pilot/live. Rehearse full journey and capture genuine sandbox backup video if authorized. In pilot, start one vendor and 10–20 testers, target 20 completed orders only if feasible. Obtain permission for real menus/photos, merchant terms, payment account, consent, support/refund process. Record physical arrival and handover independently; distinguish simulated from measured. If no pilot, say so.

Prepare a source-backed pitch narrative using `RESEARCH.md`. Never claim proven waste reduction, faster pickup, increased profits, achieved user count or a win without evidence. Report exact pilot limitations and whether payment ran in sandbox/live/mock. Do not claim organizer judging rubric or benchmark winning status beyond available evidence.

## 10. Final handoff format

Provide:

1. What actually works, grouped by P0/P1/P2 with routes and file/module references.
2. Stack and architecture decisions, deviations from PRD/TRD and reasons.
3. Setup steps and required environment variable names (no secret values).
4. Actual Novac mode, documented capabilities, redacted integration proof and blockers.
5. Actual test/build results, security issues and outstanding failures.
6. Demo link only if deployment occurred; local instructions otherwise; separate student/vendor test accounts provided through safe non-production mechanism.
7. Pilot results only if measured; evidence location and limitations.
8. Deferred features and prioritized next actions.

**Definition of success:** a deployed or reproducibly runnable original product with an auditable verified payment-to-fulfilment flow, safe behavior under races and failures, useful vendor intelligence, premium presentation and honest evidence. The product must not be called complete if required Novac integration is mock-only or critical correctness tests fail.

## 11. Initial instruction to execute

Start by inspecting the repository and reading the specifications. Create the implementation status ledger, verify project setup, identify the actual missing Novac inputs, then implement Phase 0 and the P0 critical path. Do not return only a roadmap: make concrete code changes and run tests in the current authorized workspace. Proceed through remaining phases as gates pass. If you are operating in a read-only environment, state that limitation and produce an actionable patch plan rather than claiming changes were made.

---

# DEMANOVA — Product Requirements Document (PRD)

**Team:** Outlier | **Version:** 1.0 | **Date:** 10 December 2026 | **Status:** Implementation baseline  
**Tagline:** Demand meets intelligence.  
**Competition:** GDG OAU Builders Jam 2026  
**Target:** OAU, Ile-Ife, Nigeria | **Currency:** NGN | **Time zone:** Africa/Lagos  
**Companion documents:** `TRD.md`, `AGENTS.md`, `RESEARCH.md`

## 1. Executive brief

Demanova is a campus commerce operating system for small food businesses. It converts independently verified student payments into reserved meal portions, scheduled collection capacity, actionable preparation plans, verified handover and auditable revenue records. It starts with campus food pickup, not delivery, and treats demand-to-fulfilment coordination as the primary product.

**Core loop:** Discover → choose meal → reserve capacity → pay through Novac → verify → prepare → collect → reconcile → learn.

**One-line pitch:** Demanova helps campus kitchens cook against committed demand, while students pay ahead and collect meals around their lectures.

**North star:** Completed, independently verified paid meal orders with on-time pickup, not accounts created or dashboard clicks.

**Positioning:** A conventional marketplace stops at order placement. Demanova coordinates the physical production obligation after payment and makes that obligation visible and measurable. Pre-ordering is not itself novel; the differentiation is the integrated, accessible workflow for small campus vendors.

## 2. Competition and evidence discipline

- The organizer's public announcement states that teams of three should build practical software for an OAU campus problem and integrate the Novac Payment API; the announced event period is 7–15 December 2026. Verify the official submission cutoff/time and reuse rules with organizers. Do not assume the deadline is midnight or that reuse of old work is permitted.
- Travidox (https://travidox.vercel.app/) is the user's quality benchmark, identified by the team as last year's winner; the winning claim has not been independently verified. Match or exceed its breadth of public product presentation and interactive previews, not its investment features, assets, claims, or source code. See §8 and `RESEARCH.md`.
- Local campus reporting from December 2025 documents convocation-related sales fluctuations and one vendor adjusting preparation quantities. Research in Qatar and Italy supports the need to examine overproduction and uncollected pre-orders. These are contextual evidence, not proof of Demanova's impact.
- The South Africa / University of the Free State lead remains unverified. Do not include a specific claim or statistic until the original source has been obtained.
- All pilot targets, forecasts, demo datasets, pricing and timelines in this PRD are proposals, not achieved results. No invented vendors, testimonials, customers, payments, awards, savings, partners, success rates or endorsements.

## 3. Problem and jobs to be done

| Persona | Job to be done | Existing friction to validate | Desired outcome |
|---|---|---|---|
| Student between lectures | Find an affordable available meal and collect it predictably | Queues, sellouts, uncertain opening times, payment ambiguity | Known price, slot and order status; faster handover |
| Vendor owner | Know how many portions are sold and what needs cooking | Demand uncertainty, excess or insufficient production, manual payment checks | Clear commitments, practical preparation plan and payment records |
| Kitchen staff | Fulfil paid orders in a manageable sequence | Unstructured orders, missed deadlines, inconsistent handover | Prioritized production board with deadlines and exceptions |
| Pickup staff | Hand food to the correct customer exactly once | Verbal claims, reused screenshots, confusion | Vendor-scoped single-use verification |
| Operator/support | Resolve payment and fulfilment mismatches | No shared evidence or exception queue | Auditable cases with accountable decisions |

Do not assume every vendor experiences the same problem. Interview a willing vendor, kitchen worker and students. Test whether the main bottleneck is preparation, cashier queues, food availability or collection; the workflow must not claim to eliminate a bottleneck it cannot address.

## 4. Goals, non-goals and product boundaries

### Goals

1. Ship one complete Novac-backed, independently verified purchase-to-handover journey.
2. Enforce meal availability and pickup capacity, including concurrent purchases.
3. Turn paid demand into a vendor-readable production plan with deadlines and explicit infeasibility alerts.
4. Give students clear pricing, collection windows, payment status and order receipts.
5. Support reconciliation and exception handling rather than hiding operational problems.
6. Deliver an original, premium, responsive public site and student/vendor interfaces on par with the benchmark's presentation ambition.
7. Gather local evidence and ship a reproducible demonstration, with sandbox and real pilot records separated.

### Non-goals for the jam

No delivery fleet, wallet, lending, pooled funds, independent escrow, crypto, multi-vendor checkout, native app, marketplace payout infrastructure, medical/dietary guarantees, fully autonomous kitchen control, or general-purpose ERP. Do not promise automated refunds or split settlements without verified provider support and merchant authorization. No required integrations other than the contest-required Novac API; other tools are replaceable implementation choices.

## 5. Scope and priorities

P0 is a release gate. P1 is valuable only after the P0 workflow passes. P2 is explicitly optional. A page is complete only if it has real interactions, authorization, meaningful states and tests; decorative previews are labelled as previews.

| ID | Module | Priority | Acceptance summary |
|---|---|---|---|
| F01 | Public landing and product tour | P0 | Original visual system, live or labelled previews, accessible CTAs |
| F02 | Authentication and scoped roles | P0 | Student, vendor and staff access correctly isolated |
| F03 | Vendor onboarding/menu | P0 | Authorized vendor creates items, price, stock, hours, pickup and prep constraints |
| F04 | Marketplace and item detail | P0 | Browse only published menus, filters, stock and meaningful availability |
| F05 | Cart and slot reservation | P0 | Server-computed totals, one vendor per cart, expiring hold, capacity conflict recovery |
| F06 | Novac checkout and verification | P0 | Verified payment only, idempotent commit, pending/failure/late-payment states |
| F07 | Student order timeline and receipt | P0 | Real state progression, receipt reference, accurate ready/pickup instructions |
| F08 | Vendor dashboard / live orders | P0 | Actual paid demand, work queue, readiness and exception counts |
| F09 | Production planning engine | P0 | Deterministic, capacity-constrained recommendations for paid obligations |
| F10 | Kitchen and pickup workflow | P0 | Authorized preparation, ready, scan/manual code, atomic one-time collection |
| F11 | Transactions and reconciliation | P0 | Paid, refunded, unresolved and fulfilled records separately displayed/exportable |
| F12 | In-app alerts and support cases | P0 | Ready, delays, payment uncertainty and actionable exceptions |
| F13 | Admin/support console | P0 | Minimal authorized case queue, audit trail and no fabricated payment overrides |
| F14 | Pilot, QA, demo and documentation | P0 | Reproducible demo, tests, evidence manifest and actual provider status disclosure |
| F15 | Forecasting and demand insights | P1 | Separate confirmed commitments and estimated walk-ins, uncertainty and provenance |
| F16 | Inventory / recipe intelligence | P1 | Ingredient constraints and low-stock alerts based on vendor-entered data |
| F17 | AI copilots and menu extraction | P1 | Scoped tool-backed answers, structured output, reviewed OCR import |
| F18 | Spending and vendor advanced analytics | P1 | Correct date filters, totals, data provenance and downloadable reports |
| F19 | Vendor learning, feedback and reviews | P1 | Practical guides; reviews only from completed orders; moderation |
| F20 | Group ordering, favorites, rewards | P2 | One vendor, explicit payer, no redeemable cash or misleading rewards |
| F21 | Surplus offers, multi-campus, billing | P2 | New policies and integrations required; no placeholder buttons presented as live |

## 6. Core journeys and policies

### 6.1 Student happy path

1. A student opens a mobile-friendly marketplace. Browse available vendors, location text, price, pickup hours and time-to-collection estimate; each estimate has a freshness state.
2. Choose meals and quantities from a single vendor; configure permitted options. Vendor-entered ingredient/allergen information is shown as unverified by the platform unless independently checked. No safety guarantees.
3. Choose a pickup window. The server validates menu version, availability, lead time, portion counts and window capacity. It creates a 10-minute proposed checkout hold (configurable and adjusted to provider session expiry).
4. Show itemized NGN total, disclosed fees, collection address, hold deadline and cancellation/refund policy before payment. Server creates Novac checkout using verified documentation.
5. After returning, show “Checking payment” until the backend independently confirms it. No success based on redirect parameters, uploaded transfer receipt or UI state.
6. Confirm paid order, record reservation conversion, update vendor demand and show receipt/reference plus expected pickup window.
7. Vendor starts preparation and marks order ready. Student receives an in-app alert, and a short-lived pickup QR/manual code becomes available.
8. Staff validates code, sees the order summary and confirms handover. Both views update to collected; repeated use is rejected. Student can leave optional feedback.

### 6.2 Vendor onboarding and daily operations

- Invite owner/staff; approve merchant identity, account/payment configuration and consent before real purchases. Pilot admin can manually approve eligibility; do not claim payment provider KYC has occurred unless confirmed.
- Enter business name, location directions, hours, pickup instructions, menu photos and prices, portion budgets by service day, prep lead times, batch capacity and pickup limits. Offer simple defaults, all marked vendor-configured.
- Preview storefront, publish available menu, pause sales, adjust future capacity only when it does not violate existing commitments.
- Monitor paid demand versus unverified checkout holds. View batches, deadlines, bottlenecks and risk alerts. Accept or revise proposed batches; existing paid obligations cannot disappear.
- Kitchen staff mark preparing and ready; pickup staff scan and confirm handover. Vendor can report a stockout or delay rather than pretending it was fulfilled.
- View payment totals, refund cases, outstanding paid orders and reconciliation status. Export scoped CSV. End of service: log prepared, walk-in sales, uncollected and leftover portions, with source labels.

### 6.3 Exceptions and commercial policies

| Scenario | Product response |
|---|---|
| Last meal/slot taken | Do not charge; refresh availability and offer valid alternatives |
| Price changes before hold | Requote and require confirmation; existing valid hold uses immutable snapshot |
| Checkout cancelled or expires | Release hold atomically; continue payment reconciliation for late confirmations |
| Provider unavailable | Show unavailable/pending state; preserve existing orders; disable new live checkout if unsafe |
| Payment verified after hold release | Attempt atomic reallocation of same valid window; if unavailable, open paid-unallocated case and request approved alternative or refund; never double-sell |
| Payment mismatch/duplicate provider reference | Quarantine and alert support; do not confirm order or silently discard money |
| Vendor delay | Identify affected orders; propose alternative windows only with capacity and student consent; keep existing promise visible |
| Cancellation before cooking | Request cancellation; release future capacity only under approved workflow; track refund separately |
| Cancellation after cooking | Apply clearly disclosed vendor policy; support reviews exceptions; no automatic punitive fees |
| Vendor cannot fulfil | Mark fulfilment exception, inform student, track resolution/refund until confirmed |
| No show | Send reminder and apply vendor-approved grace period; preserve paid/uncollected status; record outcome; never auto-mark collected |
| QR lost or shared | Authenticated student may rotate code; revoke old one; staff validates against vendor and order status |
| Weak network at pickup | Show last known status with freshness; retry online; do not silently permit offline redemption in P0 |

Pilot default: configurable pickup grace period of 15 minutes, no automatically asserted no-refund policy. Vendors must disclose terms and agree to exception processes before live checkout. If refund initiation is unsupported, staff can record provider-confirmed manual refunds with evidence and audit log; a refund request is not a completed refund.

## 7. Information architecture and route specification

### Public

| Route | Contents and interactions |
|---|---|
| `/` | Hero, interactive/labelled previews, problem, workflow, feature sections, student/vendor paths, evidence, FAQ, final CTA |
| `/marketplace` | Public vendor/meal browsing; login only for transactions, not discovery |
| `/vendors/[slug]` | Vendor profile, menus, location/directions, opening/slot information |
| `/how-it-works` | Workflow, payment/collection transparency, actual feature availability |
| `/for-vendors` | Vendor value, onboarding request, example preparation board |
| `/help` | FAQ, support contact and order issue routing |
| `/privacy`, `/terms` | Actual pilot terms, collection/refund policy, data handling; review before launch |
| `/auth/sign-in` | Auth, recovery, safe role redirection |

### Student app (`/app`)

| Route | Required elements | Priority |
|---|---|---|
| `/app` | Upcoming pickup card, recent orders, actual spending summary, browse CTA, alerts | P0 |
| `/app/marketplace` | Search, categories, vendor cards, sort/filter, availability | P0 |
| `/app/cart` | Quantities, line totals, slot selection, unavailable item recovery | P0 |
| `/app/checkout/[orderId]` | Hold timer, immutable quote, Novac checkout and payment status | P0 |
| `/app/orders` | Active/completed/problem states, date filter | P0 |
| `/app/orders/[orderId]` | Timeline, reference, receipt, pickup code, delay/refund actions | P0 |
| `/app/notifications` | Durable notifications, read/unread, links to relevant orders | P0 |
| `/app/settings` | Profile, privacy, preferences, logout | P0 |
| `/app/insights` | Actual spending, frequency, category breakdown, refunds netted correctly | P1 |
| `/app/assistant` | Available meals within budget/time, scoped recommendations, links to item cards | P1 |
| `/app/favorites`, `/app/rewards`, `/app/groups` | Optional functional extensions; omit nav if not shipped | P2 |

### Vendor app (`/vendor`)

| Route | Required elements | Priority |
|---|---|---|
| `/vendor` | KPIs, paid demand vs estimated, next deadlines, current alerts, revenue summary, live event list | P0 |
| `/vendor/orders` | Queue, filters, payment/fulfilment badges, details and permitted actions | P0 |
| `/vendor/kitchen` | Kanban/list with preparation deadlines, batch cards, start/ready actions | P0 |
| `/vendor/planner` | Confirmed demand by window, available resources, recommended batches, vendor approval, risk reasons | P0 |
| `/vendor/menu` | CRUD, photo, price, active dates, availability and stock budgets | P0 |
| `/vendor/pickup` | Camera scan/manual code, order preview, explicit confirm, result and recent scans | P0 |
| `/vendor/slots` | Hours, window capacity, lead time, future allocations, conflict warnings | P0 |
| `/vendor/transactions` | Verified payments, unresolved cases, refund statuses, export/reconciliation | P0 |
| `/vendor/settings` | Staff roles, business details, pickup instructions and policies | P0 |
| `/vendor/insights` | Forecasts, uncertainty, fulfillment and performance trends, source labels | P1 |
| `/vendor/inventory` | Ingredients, recipes, movements, availability constraints | P1 |
| `/vendor/assistant` | Read-only operational copilot and draft actions | P1 |
| `/vendor/learn` | Practical prep, security and operations guidance; no fabricated certification | P1 |

### Admin app (`/admin`)

Minimal P0 routes: `/admin/vendors`, `/admin/cases`, `/admin/cases/[id]`, `/admin/audit`, `/admin/health`. Merchant approval, support cases, reconciliation exception status, audit inspection and system health; no unrestricted financial overrides. Access is not granted by a client-side role selector.

## 8. Visual product specification — Travidox-level breadth, original Demanova design

The public Travidox page exposes a feature-led narrative, interactive market preview, gamified learning, automated bot preview, live-data/news section, security center, AI alerts, social/community section and FAQ/footer. These are public presentation observations, not evidence that its private functionality works. Translate these patterns into a coherent commerce narrative. Do not copy brand assets, layout pixel-for-pixel, screenshots, copy, metrics, or financial product mechanics.

### 8.1 Landing page (desktop + mobile)

1. **Navigation:** Demanova wordmark, Product, For Students, For Vendors, How it works, Sign in, primary CTA. Mobile menu and keyboard-accessible controls.
2. **Availability strip:** Optional live participating-vendor availability; fallback “Explore a sample campus menu” with explicit demo label. No synthetic ticker pretending to be live.
3. **Hero:** “Demand meets intelligence.” Supporting copy: “Order ahead. Cook against demand. Collect without guesswork.” Two CTAs: Find a meal / Explore vendor tools. Original layered dashboard preview with paid demand, next pickup and preparation plan.
4. **Local problem/evidence:** Three compact cards (student waiting, vendor planning, uncollected orders). Reference verified studies and local reporting; no projected impact presented as achieved.
5. **Core loop:** Interactive or static seven-stage demand-to-fulfilment visualization. Show exactly how payment creates a preparation obligation.
6. **Feature bento:** Smart pickup, verified payments, capacity-aware scheduling, kitchen board, demand intelligence, reconciliation. Each tile links to an actual page or explicitly labelled demo.
7. **Marketplace showcase:** Representative meals, location labels, real/seeded distinction, transparent prices and pickup availability.
8. **Production planner showcase:** Switch between paid commitments, kitchen capacity and illustrative forecast; slider or slot selector changes displayed plan via genuine local calculation.
9. **AI intelligence:** Grounded insight examples, bottleneck and delay alerts, contextual explainability. If P1 unavailable, describe deterministic recommendations instead of claiming Gemini works.
10. **Student and vendor split:** Two journeys, practical benefits and separate onboarding CTAs.
11. **Campus operations and trust:** Payment verification, single-use pickup, clear support/reconciliation. No “bank-grade”, uptime or compliance claims without proof.
12. **Impact/evidence:** Only actual consented pilot metrics when measured, otherwise show the measurement plan. Never fabricate customer logos, partner endorsements or testimonial cards.
13. **Vendor learning/support and community:** Actual guides and support links; no fake forum posts or activity counters. Optional feedback form.
14. **FAQ and final CTA:** How pickup works, fees, cancellation, pending payment, vendor enrollment and data use. Footer with working navigation, contact and legal links.

### 8.2 Design system

Proposed creative direction (not yet user-approved): warm editorial commerce + precise analytics, not a generic neon fintech clone. Use off-white backgrounds, forest/teal primary accents, charcoal typography, amber exception state and red danger state. Provide polished dark mode only if the light theme is complete.

| Token | Proposed value / use |
|---|---|
| Canvas | `#F7F8F4` |
| Surface | `#FFFFFF` |
| Ink | `#142521` |
| Muted ink | `#53635E` |
| Primary | `#12624E` |
| Primary dark | `#0C4537` |
| Accent | `#D5EF8A` (dark text only) |
| Border | `#DCE4DD` |
| Warning | `#9A5A12` with light background |
| Danger | `#B42318` with light background |
| Radius | 12px controls, 18px cards, 24px showcase |
| Type | Geist or another licensed clean sans; strong editorial headings; tabular numbers |
| Grid | 12 columns desktop, 6 tablet, 4 mobile; 4/8px spacing scale |

Use WCAG AA contrast targets, visible focus, 44px practical touch targets, keyboard navigation, labelled charts and semantic headings. Desktop app shell: ~240px sidebar, contextual top bar, constrained content, date controls, role-specific nav. Mobile: bottom navigation for top student actions, sheet-based filters/cart, full-width order cards; vendor kitchen/pickup actions remain usable on inexpensive phones. Test 360, 390, 768, 1024, 1440px widths.

### 8.3 Interaction and quality rules

- A single visual language across landing, student, vendor and admin. Use original photography with consent/license and meaningful alt text. Prefer actual OAU pilot images once obtained; seed images clearly marked.
- Show loading skeletons, empty states, stale/offline badges, retry states, errors, success and authorization denial. Do not use indefinite spinner for pending payment.
- Use subtle motion (120–240ms) with reduced-motion support. No slow decorative intro on low-bandwidth mobile.
- Charts derive from scoped records; axes, units, legends, date range and data-mode label required. Screen readers get equivalent text/table summaries.
- No placeholder buttons, dead nav, `href="#"`, hardcoded metrics masquerading as live, Lorem ipsum, bogus reviews or decorative dashboards presented as production-ready.
- Provide a guided product tour/demo workspace separated from actual accounts. The demo may seed illustrative data, but every relevant surface must label it consistently.

## 9. Intelligence UX and requirements

### 9.1 P0: paid-demand planner

The core intelligence is deterministic, not an LLM. Inputs: verified order lines, promised collection windows, prep lead times, vendor batch sizes, available kitchen resource time, portion stock, currently prepared stock, and known outages. Outputs: recommended batches, latest start times, assigned quantities, capacity use and explicit at-risk order list. Confirmed paid demand is a floor, not an AI estimate.

Example (illustrative): 24 paid portions due at 12:15, batch capacity 12, prep time 15 min and one station → two sequential batches required, both finishing by the target pickup time after a configurable packing buffer. If the kitchen cannot start early enough, flag the exact shortfall; do not invent a new pickup promise. Vendor approves changes; students approve a moved promised slot.

### 9.2 P1: statistical forecast

Only estimate incremental demand beyond current known paid commitments; avoid counting preorders twice. Separate planned service, recorded walk-ins, sold-out censored intervals, canceled orders and unknown data. In cold start, display “Insufficient history” and optional vendor-defined scenario, never an accuracy claim. Show estimate range and provenance where supported. See `TRD.md` for algorithm, backtesting and fallback.

### 9.3 P1: copilots

Student: “What can I collect after 2 PM under ₦1,500?” → database-backed results with price, availability, freshness and item link; no purchase without explicit checkout. Vendor: “Why is my 12:30 window at risk?” → grounded orders, capacity constraints and proposed next step. Menu photo import generates draft items and prices; human reviews before publish. Gemini is optional; no customer PII or raw financial credentials in prompts. Model cannot confirm money, change orders, decide refunds or execute privileged actions.

## 10. Analytics and success criteria

All pilot numbers below are targets, not results. Establish a baseline with the same vendor and comparable service times. Convocation 10–12 December 2026 can confound demand; annotate special events and do not compare unlike periods without qualification.

| Metric | Definition | Initial target / guardrail |
|---|---|---|
| Activated vendors | Approved vendor with published real menu and at least one actual order | 1 initially; 2–3 stretch |
| Student testers | Consented distinct testers | 10–20 initial; 20–50 stretch |
| Completed orders | Distinct orders with verified payment and successful handover, excluding demo | 20 if live pilot feasible |
| Verified gross payment volume | Sum independently verified successful payment attempts in NGN, excluding demo; include unresolved separately | Report actual, no fabricated target achieved |
| Median physical pickup wait | Handover time minus independently recorded arrival time for measured orders | Compare with baseline; report n and missingness |
| Ready on time | Orders marked ready on/before promised window start / eligible paid allocated orders | Proposed ≥90% pilot target |
| Outstanding obligations | Verified paid orders not collected/refund-resolved, including exceptions | All visible; zero silently lost |
| Portion reconciliation | Prepared, sold/collected, spoiled/leftover, and unexplained difference per item/day | Report complete records; distinguish estimates |
| Duplicate financial/collection actions | Successful duplicate commits or redemptions | 0 in tested cases |
| Manual payment check time | Measured staff time per order before vs during pilot | Report actual comparison |
| Forecast quality | WAPE/MAE on eligible held-out periods; baseline comparison and sample size | No accuracy claim without reliable history |
| Satisfaction and retention intent | Optional consented feedback + willingness to continue | Report verbatim with permission and denominator |

Events: `marketplace_viewed`, `item_viewed`, `hold_created`, `checkout_started`, `payment_verified`, `allocation_exception`, `order_preparing`, `order_ready`, `arrival_recorded`, `order_collected`, `refund_requested`, `refund_confirmed`, `plan_approved`, `pilot_feedback_submitted`. No payment credentials, raw pickup tokens or unnecessary student identifiers in analytics. Canonical order data, not analytics events, determines financial totals.

## 11. Business model (hypotheses)

Free onboarding and pilot; test a vendor subscription or disclosed per-order service fee only after validating fees and vendor margins. Potential tiers: basic ordering and pickup; Pro planning, reporting and alerts. Avoid charging for unbuilt features or forcing a wallet. Merchant is responsible for food and service terms; verify legal/payment-provider obligations and any campus permissions before live operations.

Unit economics worksheet: completed order value × service fee (if authorized) + subscription revenue − actual provider fees − support/refund costs − infrastructure. Show assumptions and sensitivity, not projected profit as fact. Expand first to nearby Ile-Ife vendors, then other campuses after evidence of repeat usage and feasible merchant onboarding.

## 12. Pilot playbook

1. Approach one vendor with frequent demand fluctuations or queues; ask about prep, stock, payment and pickup pain. Obtain permission for menu photos, business data and a small pilot; agree capacity, prices, refunds and staff training.
2. Record comparable baseline observations and definitions. If no historical data, record a fresh service window. Do not collect full student IDs unless needed and authorized.
3. Configure real vendor menu and constrained service slots; test sandbox separately before allowing actual purchases.
4. Invite 10–20 students, explain pilot and consent, start with limited orders; recruit more only if vendor can serve them safely.
5. Measure arrival/handover, preparation, leftovers, order/payment status and feedback. Mark missing observations as missing, not zero.
6. Reconcile every paid order; close support cases or explicitly document remaining obligations. Obtain consent for testimonial quotes/photos. Report sample size, baseline, period, data quality and limitations.

## 13. Demo and pitch

Proposed 3–4 minute flow (adjust to actual organizer time limit):

- 0:00–0:30: relatable campus problem + local reporting and research evidence, not unsupported market claims.
- 0:30–0:55: public landing and student marketplace; show real vendor menu if approved.
- 0:55–1:35: reserve a meal and pay through Novac sandbox or authorized real flow; show backend verification and pending state if necessary.
- 1:35–2:10: vendor screen updates paid demand, remaining capacity and proposed batches. Explain deterministic planning and one risk scenario.
- 2:10–2:40: mark preparing/ready, show student notification and pickup QR; confirm handover; reject second redemption.
- 2:40–3:10: reconciliation and actual pilot evidence, or transparent sandbox results if a live pilot was not possible.
- 3:10–3:40: business hypothesis, expansion and closing. Ask judges to evaluate real workflow rather than unverified claims.

Have a rehearsed backup recording of a genuine sandbox run, screenshots from the deployed build, and a demo tenant reset script. Clearly disclose prerecorded vs live, simulated vs provider-sandbox vs actual money. Never fake a webhook or edit the database to pass off mock transactions as provider verification.

Suggested pitch slides: global context; evidence; OAU problem; solution loop; live demo; technical differentiation; measured pilot; business model; competition/alternatives; roadmap/team. Include source links and dates. No made-up TAM or judging rubric weights; ask organizers for scoring criteria.

## 14. Delivery schedule and owners

Five build days (10–14 December), submission on 15 December subject to organizer cutoff. Work in parallel; earlier actual cutoff overrides this schedule.

| Day | Builder A (system/intelligence) | Builder B (product/UI) | Builder C (payments/ops) | Exit gate |
|---|---|---|---|---|
| Dec 10 | DB model, auth/RBAC, hold transaction | Design tokens, landing, app shells | Obtain Novac docs/credentials, merchant interviews | Repo boots, schema runs, API evidence recorded |
| Dec 11 | Order allocation + planner foundation | Marketplace, cart, order states | Provider adapter, checkout + verification | End-to-end sandbox payment verified or explicit blocker |
| Dec 12 | Planner and capacity tests | Vendor kitchen/pickup interfaces | Fulfilment, QR, reconciliation | P0 full journey + race tests |
| Dec 13 | Forecast/AI if P0 green, otherwise fix core | Responsive polish, previews, accessibility | Small pilot if authorized, exception testing | All P0 blockers tracked; demo ready |
| Dec 14 | Freeze, security and acceptance review | Video/deck, product walkthrough | Reconcile pilot, evidence, backup recording | Release candidate, checklist complete |
| Dec 15 | Submission verification | Final assets | Portal and organizer checks | Submitted before verified deadline |

User-provided brand: Demanova, Team Outlier. Other team assignment and visual choices are proposed. De-scope P2, then P1, before compromising payment integrity or P0 fulfilment.

## 15. Release definition of done

- Public app deployed and responsive; source repo with setup and documented environment variables.
- Actual provider mode clearly indicated; official Novac contract verified and sandbox or authorized live transaction evidence attached. A mock-only demo is not completion of the required integration.
- Student and vendor flows operate across separate accounts using same order data; no hardcoded dashboard state presented as live.
- Atomic capacity holds and conversion, late payment case, payment replay, cross-tenant access and double pickup covered by tests.
- Planner produces explainable recommendations and flags infeasible commitments.
- Support and reconciliation visible; no paid order abandoned. Real pilot data separated from test data.
- All P0 routes have meaningful actions, error/loading/empty states and mobile layout. Optional features hidden or labelled preview.
- README, migration/seed procedure, test output, demo instructions, known limitations and evidence manifest current.
- Final claims audit: actual observed results only. A visually impressive but nonfunctional flow does not pass.

## 16. Open decisions / blockers

Official Novac API documentation, credentials, test mode, webhook or status-verification capabilities, merchant account ownership, refund/settlement terms and official submission cutoff remain to be obtained. Travidox private dashboard implementation not verified. Brand/domain availability, participating vendors, actual food prices, pilot approvals and reliable historical data are unconfirmed. Resolve these explicitly in `DECISIONS.md` as evidence arrives. Use a labelled mock adapter for development only, not as a substitute for the mandatory integration.

---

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

---

# DEMANOVA — Evidence, benchmark and integration research

**Research date:** 10 December 2026 | **Team:** Outlier

## 1. Source hierarchy and constraints

The user-provided project context (`Pasted text(20261210-012637).txt`) defines the branding, target market, vision, feature priorities, case-study leads, pilot targets and benchmark. This document verifies accessible public evidence and records what is unresolved. The PRD/TRD make additional proposed engineering decisions, not claims about existing functionality. Links below are provided so the implementation agent and pitch author can inspect original sources. Do not use the user-provided brief as proof of external facts without corroboration.

## 2. Competition

- Organizer account: [GDG OAU on X](https://x.com/GDGOAU). The public announcement was accessible via an indexed mirror: https://xitter.cf/GDGOAU . It describes a three-person team, software addressing an OAU campus problem, Novac Payment API integration, and 7–15 December 2026 event dates; announced prizes total ₦225,000 (₦100,000 / ₦75,000 / ₦50,000).
- Registration portal: https://build.gdgoau.com/ — not accessible through the research browser at time of check. Confirm actual deadline time, deliverables, judging rubric and reuse/eligibility rules directly. The prize amounts are organizer-announced, not independently guaranteed. No official judging weights were retrieved.
- Travidox is identified as last year's winning benchmark in the user's brief; that winner claim was not independently corroborated. Do not present it as verified in pitch materials.

## 3. Travidox public feature inventory and translation

Source: [Travidox public landing page](https://travidox.vercel.app/), retrieved 10 December 2026. The HTML/public text was accessible. No authenticated dashboard, source code, private architecture or independent validation of its functionality/traction was obtained. This is a feature-presentation benchmark, not an audit or a pixel-perfect design reference.

| Observed public presentation | Original Demanova equivalent |
|---|---|
| Market data loading/hero and primary CTA | Vendor availability strip, clear student and vendor CTAs, layered product preview |
| Three feature highlights | Verified demand, pickup capacity, intelligent preparation |
| Fractional investing showcase | Actual menu cards, prices and available pickup windows |
| Learning/certification feature | Vendor operational and payment-safety guides, no fake credentials |
| Gamification, progress and XP preview | Optional genuine loyalty or service progress; no fictional balances or cash redemption |
| Trading automation explanation and control | Human-approved production planning preview and vendor controls |
| Market chart and financial news | Paid demand and estimated demand by time, kitchen operations context |
| Security center and alert cards | Payment verification, QR safety, support and reconciliation transparency |
| Social-proof/impact section | Measured pilot outcomes only, otherwise pilot objectives and definitions |
| AI market insights and alerts | Grounded demand/stock/late-order recommendations and explained risk alerts |
| Community and discussion section | Actual campus vendor guides, feedback and onboarding; no fake social posts |
| FAQ, newsletter, footer | Useful FAQ, optional consented mailing list if implemented, working legal/help links |

Do not copy Travidox's code, assets, text, brand, product claims or investment mechanics. Do not reuse its displayed user counts, asset totals or uptime claims as Demanova targets or achievements. Inspect visual screenshots manually in a browser if exact layout comparisons are needed; public text retrieval alone did not verify typography/spacing or private routes.

## 4. Evidence suitable for pitch (with limits)

### Qatar — campus food overproduction

Abdelaal, A. H., McKay, G., & Mackey, H. R. (2019). *Food waste from a university campus in the Middle East: Drivers, composition, and resource recovery potential*. Waste Management, 98, 14–20. Published October 2019. DOI: https://doi.org/10.1016/j.wasman.2019.08.007 ; abstract: https://pubmed.ncbi.nlm.nih.gov/31421485/ ; institutional record: https://elmi.hbku.edu.qa/en/publications/food-waste-from-a-university-campus-in-the-middle-east-drivers-co/ .

The researchers sampled food-service locations at a university campus in Qatar and estimated approximately 329.5 kg of waste per day at those sampled locations (around 80 tonnes annually in their study). They identified overproduction as the main source of excessive waste in that setting. This is evidence that demand estimation can matter for institutional food operators; it is not an estimate of OAU waste or proof that Demanova prevents it. The setting included buffet-style service and differs from OAU's small vendors. Cite the study year, location and sampling scope on any pitch slide.

### Italy — preordering is not enough

Migliavada, R., Ricci, F. Z., & Torri, L. (2021). *A three-year longitudinal study on the use of pre-ordering in a university canteen*. Appetite, 163, 105203. Published August 2021. DOI: https://doi.org/10.1016/j.appet.2021.105203 ; abstract: https://pubmed.ncbi.nlm.nih.gov/33741449/ ; study page: https://www.sciencedirect.com/science/article/abs/pii/S0195666321001100 .

The authors analyzed meal-booking patterns among 946 students over three years at the University of Gastronomic Sciences of Pollenzo. Their findings suggested that pre-ordering may create additional uncollected orders, potentially contributing to waste. This supports tracking collection and no-shows rather than treating booking as equivalent to consumption. The authors note setting-specific limitations; do not imply proven causation or universal effects.

### OAU — local demand volatility

Olusina, E. (13 December 2025). *Reporter’s Diary: Campus Food Vendors Decry Low Sales Amidst Convocation Rice Frenzy*. OAU Peeps News Agency. https://www.oaupeeps.org/2025/12/reporters-diary-campus-food-vendors.html .

The campus report describes a drop in patronage during convocation and interviews vendors, including one who said they reduced the quantity prepared daily to avoid wastage. This is relevant local anecdotal evidence that special events affect vendor demand. It is not a representative campus survey or quantified waste study. Validate with fresh interviews; do not use vendor names/logos in product without permission.

OAU's official 2026 notice dates the 50th convocation to 10–12 December 2026: https://oauife.edu.ng/obafemi-awolowo-university-50th-convocation-gate-charges-and-photography-instructions/ (19 November 2026). This is useful context for pilot timing; the current event's actual demand effect must be measured, not inferred from the 2025 story. Annotate baseline and pilot periods accordingly.

### South Africa — unverified lead

The supplied brief mentions University of the Free State campus-food waiting-time reports. A reliable matching original source was not retrieved. Do not include a specific UFS waiting-time figure, quotation or claim in the deck until verified. Use the three verified sources above instead, supplemented by local measurement of waiting time.

## 5. Novac provider evidence

Official marketing site: https://www.novacpayment.com/ (also https://www.novacpayment.com/novacpayment). It advertises payment services, business onboarding and developer integration tools. The accessible material does not establish actual request/response schemas, endpoint URLs, authentication, webhook signing, amount units, test-mode access, refund or payout details. Treat all these as unknown until official documentation is obtained.

Actions: request the organizer-provided integration pack, developer docs and sandbox credentials; confirm merchant ownership, verification mechanisms, idempotency and refund/settlement scope. Store verified contract details in `docs/novac-contract.md`, never credentials. The adapter in TRD is Demanova's internal interface only, not an external Novac contract. A real documented sandbox transaction is required for integration evidence; a mock cannot satisfy this gate.

## 6. Competitors and differentiation hypotheses

The user brief names Tarra, Chowdeck, Foodics and Too Good To Go as relevant alternatives. No detailed feature-by-feature current competitor audit was completed for this package. Do not claim they lack forecasting, preordering, reconciliation or pickup tools. Position Demanova on its specific workflow for OAU small vendors, paid capacity reservation, explainable preparation planning and verified handover. If a comparative slide is used, verify each competitor feature from official sources and date the comparison. No unsupported “first” or “only” claim.

## 7. Local validation script and evidence collection

Ask vendor: How do you decide what quantity to cook? What time is demand highest? How do you manage sellouts, late arrivals and payment verification? How many portions were prepared/sold/left over in a recent service period? What would make paid preorders operationally useful? What capacity/lead time and refund policy can you safely honor? Would you permit a small pilot, menu photos and anonymous aggregate reporting?

Ask students: Where and when do you buy lunch? How long did you actually wait in a recent purchase? What happens when meals are sold out? Would you pay ahead for a specific pickup time? What would make you trust the service? Ask for optional consent; do not collect unnecessary identity information.

Suggested evidence record fields: date/time WAT, vendor code, consent status, service event/context, item, prepared, walk-in sold, paid preorder, collected, no-show, leftover/spoiled, measurement quality, arrival/handover timestamps, payment verification mode, notes. Report missing values, sample size, baseline period and pilot period. Keep identifiable raw records private; share only redacted/aggregated evidence with consent. Pilot target is one vendor, 10–20 testers and 20 completed orders if feasible, not achieved traction.

## 8. Pitch claims audit

Allowed: “The 2019 Qatar campus study identified overproduction as a major waste driver at its sampled food outlets”; “A 2021 study of 946 canteen users suggested preorders can increase uncollected meals”; “An OAU campus report documented convocation-related sales fluctuations”; “Demanova is designed to connect verified demand to preparation and collection.”

Not allowed without product evidence: “We reduce food waste by X%”; “We save students X minutes”; “Our model is X% accurate”; “X real customers or vendors use our platform”; “Novac integration is live”; “We are the only platform doing this”; “Travidox won last year” as a verified external fact. No fake statistics, case studies or judge scoring weights. Clearly separate estimates, external research, simulation, authorized sandbox and real pilot data.
