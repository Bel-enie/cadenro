# Implementation status

**Project:** Cadenro (spec name "Demanova") · **Team:** Offscript · **Updated:** 12 December 2026

Ledger states: `DONE` (with evidence), `IN_PROGRESS`, `BLOCKED` (exact blocker), `NOT_STARTED`, `DEFERRED`. Percentages are deliberately not used.

## Phase gates

| Phase | State | Evidence |
|---|---|---|
| 0. Audit & foundation | DONE | Repo was spec-only; from-scratch Next.js 16 + PostgreSQL build. Config fails closed on bad mode combinations (`tests/unit/config.test.ts`, T37). Migrations apply on a fresh real PostgreSQL in every integration run. Auth, roles and tenant scoping tested (`tests/integration/*`, T29 cases). |
| 1. Student commerce | DONE | Catalog, storefront, cart, server quote and transactional hold. `tests/integration/reservations.test.ts` (T03–T08 on real PostgreSQL concurrency), `catalog.test.ts` (T02 reads, T22 menu versioning, T23 capacity edits). |
| 2. Payments | DONE (mock and Novac test mode); live NOT enabled | Adapter, labelled mock, checkout, independent verification, ledger, mismatch/excess/quarantine/late-payment handling: `payments.test.ts` (T09–T17, T33), `novac.test.ts` (Novac's documented responses, mocked HTTP), `novac-provider.test.ts`. **T34 DONE** (re-proven 12 December after the QA audit fix): `CDN-3SKW-JQKA-PAY1` was paid with Novac's documented success test card (`channel: card`), verified server-side and allocated on the hosted site, and the planner's paid demand rose by the order's size; `CDN-A6MW-PTAM-PAY1` was paid the same way on Novac's hosted page. The 11 December reference `CDN-HW7H-65AP-PAY1` was never paid: the smoke run then entered no card, and Novac's test environment marks a checked checkout successful. A `successful` answer must now name a payment channel (`NOVAC_INTEGRATION.md`). |
| 3. Vendor operations | DONE | KPIs, orders, kitchen board, deterministic planner + approval, scanner, menu, service days, ledger/CSV, staff, notifications via outbox: `fulfilment.test.ts` (T18–T21, T30, T38), `planner.test.ts` (T24, T25; T26 partial: stale approval has no automated test), smoke T35. |
| 4. Presentation | DONE | Food-first visual identity (warm tomato/saffron palette, display serif, original SVG dish illustrations). Landing page is an 8-section product tour (hero with live figures, ecosystem strip, today's menu, three steps, kitchen preview, kitchen tools, FAQ); engineering detail on How it works and For kitchens. Sample mode shown as one badge; seeded kitchens labelled sample. Student/vendor/admin workspaces, grouped vendor navigation, 404/error pages. 81-check cross-role HTTP smoke (`npm run e2e:smoke`) plus headless-Chrome screenshots at 1440, 1024, 768 and 390 px (`test-report.md`). Remaining visual gaps listed in `KNOWN_LIMITATIONS.md`. |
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
| Checkout via provider adapter; uncertain-create and outage handling | DONE (mock and Novac test mode) | `src/modules/payments/checkout.ts`, `/app/checkout/[orderId]` | T13, T33 |
| Independent server-side verification; browser callback never confirms | DONE | `src/modules/payments/verify.ts`, `POST /orders/:id/verify` | T09–T12, T15–T17; smoke "verify before provider success keeps order unpaid" |
| Hold → allocation conversion, late re-acquisition, paid-unallocated case | DONE | `verify.ts`, `orders/common.ts` | T14a/T14b, T15 |
| Ledger with PRIMARY / EXCESS / UNMATCHED / REFUND classes and cases for every anomaly | DONE | `financial_entries`, `support_cases` | T12, T17; smoke wrong-amount fixture → case |
| Vendor overview (paid vs unpaid holds, deadlines, window fill) | DONE | `/vendor`, `src/modules/analytics` | Smoke GET; figures come from live queries |
| Kitchen board with versioned preparing/ready transitions | DONE | `/vendor/kitchen`, `src/modules/fulfilment` | T18; smoke stale-version 409 |
| Deterministic production planner with exact infeasibility and approval staleness | DONE (staleness untested) | `src/modules/planning/planner.ts`, `/vendor/planner`, landing playground | T24, T25 unit; T26 partial (started work preserved is tested; stale approval is not); smoke planner API |
| Durable student notifications and vendor notifications via outbox | DONE | `src/modules/notifications`, `jobs` | T30; smoke "durable ready notification" |
| Signed, expiring, single-use pickup token (QR + manual), rotation, rate limits | DONE | `fulfilment/tokens.ts`, `/api/v1/orders/:id/collection-token` | T19–T21 |
| Staff scanner: preview, atomic redeem, replay, rejection of duplicates and wrong vendor | DONE | `/vendor/pickup`, `pickup/validate|redeem` | T19, T20, T38; smoke |
| Reconciliation view and CSV export (formula-injection safe) | DONE | `/vendor/transactions`, `transactions.csv` | Smoke CSV contains PRIMARY entry; kitchen role 403 |
| Cancellation request → refund case → evidence-backed refund record | DONE (refund-record half untested) | `requestCancellation`, `/admin/refunds`, `recordConfirmedRefund` | Cancellation half covered by integration tests; admin refund pages render in smoke; the refund-record functions have no automated test yet (see "Gaps") |
| Admin console: health, case queue, vendor approval, audit, jobs, demo reset | DONE | `/admin/*` | Smoke renders all admin pages; demo reset refuses pilot (`assertDemoEnvironment`) |
| Sample seed with 24-portion planner fixture, labelled fictional tenants, `SEED_VERSION` tracked in `app_meta`, reset refusing pilot | DONE | `src/modules/demo/seed.ts`, `scripts/seed.ts`, `demo-reset.ts`, `scripts/prepare-deploy.ts` | `npm run demo:reset` output in `test-report.md`; prepare-deploy re-seeds a hosted database only when the version changes |
| Reviews of collected orders (rating 1 to 5, optional comment, once per order, first name shown) | DONE | `db/migrations/0005_order_reviews.sql`, `src/modules/reviews`, `POST /api/v1/orders/[id]/review`, order page form, kitchen pages, kitchen dashboard | `tests/integration/reviews.test.ts` 2/2: only the owner, only after collection, only once, validation, averages; no moderation yet |
| `npm run judge`: README claims checked against the tests that prove them | DONE | `scripts/judge.ts` | Run recorded in `JUDGE.md` |
| Background jobs: hold expiry, payment polling with backoff, outbox dispatch, no-show flagging | DONE | `src/modules/jobs`, `/api/v1/jobs/run`, dev ticker | T08, T30, T38 |
| Landing page: hero with live figures, ecosystem strip, live menu, three steps, kitchen preview, FAQ; evidence (cited), oversell safeguards and planner playground on the detail pages | DONE | `src/app/(marketing)/page.tsx`, `how-it-works/page.tsx`, `for-vendors/page.tsx` | Smoke GET; no metrics claimed; sources linked; screenshots at four widths |
| Events and catering: enquiry, conversation, versioned quotations checked by the planner, acceptance with a 30-minute hold, payment through the ordinary verified checkout, then planner, kitchen board and pickup code | DONE | `db/migrations/0006_events.sql`, `src/modules/events`, `/app/events*`, `/vendor/events*`, `/api/v1/events*`, `/api/v1/vendor/:id/events*`, storefront link, landing section, "Event booking" tags | `tests/integration/events.test.ts` 10/10 on real PostgreSQL; production browser run 15/15 with a Novac test payment (`CDN-199M-RWVW-PAY1`, `test-report.md`). Deposits, delivery and multi-kitchen events are out of scope |
| Sample data stays fresh without deleting orders (pickup days and planner fixture added for the coming days) | DONE | `src/modules/demo/refresh.ts`, cron route, `scripts/prepare-deploy.ts`, `npm run demo:refresh` | `tests/integration/demo-refresh.test.ts` 3/3; the production deploy of `e3fd269` reported "leaving its orders as they are" and topped up |
| Checkout pressed in several tabs at once: one attempt, one address | DONE | `src/modules/payments/checkout.ts` (`settleInFlight`) | T13b (fails without the change); HTTP race against Novac's sandbox locally and in production |
| Novac webhook delivery | BLOCKED (account owner) | `/api/v1/webhooks/novac` | No webhook reached production after three test payments on 12 December; the URL must be entered in the Novac dashboard. Payments verify without it |
| Real Novac sandbox checkout + verification (T34) | DONE (test mode) | `src/modules/payments/novac-provider.ts`, `/api/v1/webhooks/novac` | Hosted sandbox smoke 81/81 (2 mock-only skipped) on 12 December 2026 after commit `70ce9ee`: card-paid `CDN-3SKW-JQKA-PAY1` verified, unpaid `CDN-WS6Q-J7QE-PAY1` stayed unpaid. Earlier smoke references (such as `CDN-HW7H-65AP-PAY1`) were not paid and are not evidence. Webhook URL still to be entered in the Novac dashboard by the account owner |
| Sign-in and sign-up pages (reference layout), Google sign-in | DONE (code); Google BLOCKED on an OAuth client | `/auth/*`, `src/lib/google-oauth.ts`, `/api/v1/auth/google/{start,callback}`, migration 0004 | `google-oauth.test.ts` (19 unit), `google-accounts.test.ts` (6 on real PostgreSQL, incl. concurrent first sign-in and no takeover of password accounts). The round trip with Google has not run: no `GOOGLE_CLIENT_ID`/`SECRET` exists yet, so the sign-in pages show email sign-in only |
| Brand: original logo, icon set, manifest, link previews | DONE | `public/brand/`, `src/app/icon.svg`, `manifest.ts`, `docs/brand.md` | Rendered and inspected at 16 px to 512 px |
| Home page brand film (two-scene 10 s loop, original SVG artwork) | DONE | `src/components/marketing/brand-film.tsx`, `globals.css` | Frames at 5.6 s and 7.6 s inspected; pauses off-screen; static first scene under reduced motion. A real video clip is NOT_STARTED (slot `FILM_VIDEO`) |
| Kitchen workspace frame (dark icon rail, 72 px top bar, search, notification bell, account menu) | DONE | `src/components/vendor/vendor-shell.tsx`, `vendor-rail.tsx`, `order-search.tsx` | Screenshots at 1440, 1024 and 390 px inspected; bell queries `tests/integration/vendor-notifications.test.ts` |
| Orders overview (KPIs, status tabs with counts, three-section order cards, print, CSV export, paging, notification focus) | DONE | `/vendor/orders`, `src/modules/orders/board.ts`, `src/components/vendor/order-card.tsx`, `/api/v1/vendor/:id/orders.csv` | `tests/unit/order-board.test.ts` (8); every vendor page returned 200 with a sample owner session |
| Smart Slots (Recommended / Available / Filling up / Not enough left / Fully booked / Closed) | DONE | `src/lib/smart-slots.ts`, cart picker, storefront | `tests/unit/smart-slots.test.ts` (4); cart and storefront screenshots at 1440 px. Planner-aware recommendation DEFERRED |
| Food-forward redesign: saffron landing hero, plate tiles with Add, category tiles, student home, raised cart tab | DONE | `src/app/(marketing)/page.tsx`, `src/app/app/page.tsx`, `src/components/plate-tile.tsx`, `src/components/category-tiles.tsx`, `src/components/paper-edge.tsx`, `src/modules/catalog/dishes.ts` | `tests/unit/category-tiles.test.ts` (2); screenshots at 1440 and 390 px. Real food photos DEFERRED until kitchens grant permission |
| Kitchen home redesign (saffron header, shared stat cards, per-dish plate row from portion budgets) | DONE | `src/app/vendor/page.tsx`, `src/components/vendor/kpi.tsx`, `src/components/vendor/order-card.tsx` | Screenshots at 1440 and 390 px with a sample owner session |
| NACOS-style motion (load and scroll entrances, count-up, back to top, header shadow, footer link slide) | DONE | `src/app/globals.css`, `src/components/motion.tsx`, `src/components/marketing/scroll-effects.tsx` | Hero frozen at 0/150/400/700 ms with the Web Animations API; reduced motion ends at rest. Photo carousel DEFERRED until real photos |
| Owner's food photos (jollof closing band, moi moi heroes, matching dish tiles); three kitchens on the homepage with "See all"; "Powered by" strip removed | DONE | `src/lib/food-photos.ts`, `src/components/food-photo.tsx`, `src/components/food-art.tsx`, `src/app/(marketing)/page.tsx` | Screenshots at 1440, 900 and 390 px. Photo source not confirmed (see DECISIONS) |
| Ten sample kitchens: Riverside and Sunrise, plus eight under the names of Ile-Ife restaurants chosen for the presentation (not partners; invented sample menus). Home pages feature kitchens taking orders first; plan preview groups batches of the same dish; header trimmed to two links and one mode chip | DONE | `src/modules/demo/seed.ts` (seed v3), `src/modules/catalog/dishes.ts`, `src/components/marketing/site-nav.tsx`, `src/components/mode-badges.tsx` | Local reset loads all ten; screenshots below. Real onboarding of the eight NOT_STARTED |
| Branded loading state | DONE | `src/components/brand/brand-loader.tsx` (cart pickup-time fetch) | Frozen frames inspected; route-level `loading.tsx` removed because it turned HTTP redirects and 404s into 200s |
| "Supported by" marquee | DONE | `src/components/marketing/ecosystem-marquee.tsx` | NACOS OAU, GDG OAU, Chowdeck, Kilimanjaro, Chicken Republic, Heyfood, Orda Africa, NIFST, OAU Student Affairs (DSA) and Novac, by name; owner confirmed written agreement on 2026-12-11. Logos wait for each organisation's own file. NAFDAC not listed (regulator) |
| Motion system and reliability fixes (stale cart, sign-in routing, upcoming order, planner finish time, mode wording) | DONE | `globals.css`, `components/motion.tsx`, `lib/cart-reconcile.ts`, `modules/orders/upcoming.ts`, `planner.ts`, `lib/mode-copy.ts` | Unit tests: `cart-reconcile` 8, `upcoming` 6, `planner` 11 (incl. 12:20 regression), `milestones` 4 |

### P1 (none started)

| Capability | State | Note |
|---|---|---|
| Walk-in forecasting with real data or labelled scenario | NOT_STARTED | Needs recorded history; UI states "not enabled" |
| Gemini read-only copilot | NOT_STARTED | Would be scoped tools, no payment authority |
| Inventory beyond portion budgets | NOT_STARTED | |
| Advanced analytics | NOT_STARTED | Current analytics are operational counters and the ledger |

### P2 / later

Menu images, email/SMS/push notifications, password reset, multi-campus time zones, end-of-day leftover capture: NOT_STARTED (see `KNOWN_LIMITATIONS.md`).

## Gaps and honest notes

- **Refund confirmation path** (`recordConfirmedRefund`, `rejectRefund`) is implemented with ledger and state effects and exercised through the admin UI forms, but has **no automated test**. T22's integration coverage is the cancellation-request half; the refund-record half is a test to add.
- **T31** (metrics match seeded ledger) is partially covered: the smoke checks the CSV contains the verified payment; there is no assertion comparing dashboard totals to the seed fixture.
- **T32/T40 visual checks** were done with headless Chrome at 1440, 1024, 768 and 390 px; 360 px, keyboard focus order, reduced motion and real devices are still unchecked.
- **Committed and pushed** to `github.com/Bel-enie/cadenro` (private): `3d94315` initial build, `e7ad2d4` food-first redesign and Vercel preparation, `9f91def` demo deployment needs only a database, then the deployment-record commit. No AI attribution lines by the owner's instruction.
- **Hosted evidence.** The 81-check smoke suite passed against `https://cadenro.vercel.app` on 10 December; its first hosted run had failed on a same-origin bug that local runs could not see (`DECISIONS.md`). The scheduled cron has not had its first run yet, and phone widths were checked only against the local build.

## Prioritised next actions

1. Account owner: enter `https://cadenro.vercel.app/api/v1/webhooks/novac` as the Novac webhook URL (none was delivered on 12 December), then make one test payment and check the Vercel logs for `POST /api/v1/webhooks/novac`; create a Google OAuth client and set `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, then run one real Google sign-in on the production domain. (Done: the Novac test keys shared in chat during setup have been regenerated by the account owner and replaced.)
2. Watch the first scheduled cron run (05:00 UTC daily) under the Vercel project's Crons and Logs tabs; rehearse the two-browser demo on the hosted copy and check it on a real phone.
3. Add integration tests for refund recording (T22 second half) and dashboard-vs-ledger totals (T31).
4. Browser QA on real phones and at 360 px, with keyboard navigation and reduced motion; wire the owner's generated dish and hero images into `menu_items.image_path` once supplied.
5. Pilot preconditions: vendor terms, support channel, consent, `DATA_MODE=pilot` database.
