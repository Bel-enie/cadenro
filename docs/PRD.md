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
