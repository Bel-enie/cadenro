# Test report

**Project:** Cadenro · **Date:** 10 to 16 December 2026 · **Branch:** `main` (pushed to `github.com/Bel-enie/cadenro`; hosted demo at https://cadenro.vercel.app)

Every result below was produced by actually running the command on this machine. Nothing is extrapolated. Where a scenario has no automated coverage it is listed as such.

## Run of 16 December 2026, latest (consistency pass before submission; code at `4804cce`)

| Check | Result |
|---|---|
| `npm run judge` on this machine, code at `4804cce` | **All 20 gates passed**: typecheck (21 s), lint (77 s), **238 of 238 tests** on a real PostgreSQL (276 s), and all 17 claims. Output in `JUDGE.md` |
| An earlier local run the same night | **Failed 2 of 20 gates, 237 of 238 tests**: the generated documents were out of date because `PROJECT_MANIFEST.json` was edited while the run was going. After `npm run docs:generate` the run above passed |
| GitHub Actions, `npm run judge` at `4804cce` (run 49694498679) | **Passed: all 20 gates**, typecheck (8 s), lint (10 s), **238 of 238 tests** (17 s), all 17 claims |
| Changes checked | Documentation only: the proposed 3% fee in the business model, the Google Drive link to the demo video, and test counts brought up to date. No application code changed |

## Run of 16 December 2026, later (CI, sample kitchen access, published feedback; commits `85948da` to `a42a43a`)

| Check | Result |
|---|---|
| GitHub Actions, `npm run judge` at `85948da` (first run) | **Failed: 234 of 235.** "converges concurrent first sign-ins for one Google account on a single user": one request answered "exists". A real race, fixed in `65281e2` (one statement reads the user and its Google identity); the test now runs five rounds |
| GitHub Actions, `npm run judge` at `a42a43a` (run 49686920362) | **Passed: all 20 gates**, typecheck (7 s), lint (9 s), **237 of 237 tests** (21 s), all 17 claims |
| Local, focused | `tests/integration/demo-refresh.test.ts` 4/4 (new: "gives the public sample staff accounts every sample kitchen, never a real one, and finds the kitchen paid most recently"); `feedback.test.ts` 9/9 (new: "shows on /project only answers the team chose that count, have a comment and consent, with the first name only"); `google-accounts.test.ts` passed; `npx tsc --noEmit` and `npx eslint src scripts tests` exit 0 |
| Production build of `a42a43a` | Build log: "applied 0008_feedback_publish.sql" and "Sample staff accounts can now open 27 more kitchen membership(s)." Deployment Ready |
| Live checks after `a42a43a` | The sample owner signs in (200) and the kitchen menu lists 10 kitchens; the homepage kitchen section links "Try the planner" to `/for-vendors#planner`; the sign-in page reads "Plan, menu, payments" and "every sample kitchen"; /project shows no tester quotes, because none is published yet |
| Demo video | `docs/media/cadenro-demo.mp4`: 150 s, 1920 by 1080, H.264 and AAC, 24,851,051 bytes. Twelve frames inspected: sample accounts, test-mode orders and public pages only |

## Run of 16 December 2026 (feedback, team admin access, webhook, team named; commit `f3e5bc5`)

| Check | Result |
|---|---|
| `npm run judge` at `f3e5bc5` | **All 20 gates passed**: typecheck (24 s), lint (93 s), **235 of 235 tests** on a real PostgreSQL (318 s), and all 17 claims. Output in `JUDGE.md` |
| New tests in that run | `tests/unit/feedback.test.ts` 9, `tests/integration/feedback.test.ts` 8 (including "does not credit a verified order to someone who answered while signed in to a shared sample account"), `tests/integration/staff-grants.test.ts` 3 |
| `npx tsc --noEmit`, `npx eslint src scripts tests`, `npm run docs:check` | exit 0; "All 7 generated files match PROJECT_MANIFEST.json", 9/9 |
| Production build after `GRANT_ADMIN_EMAILS` was set (redeploy of `08b0ca3`) | Build log: "Team admin grants: 1 granted, 0 already admin, 0 with no Google sign-in yet, 0 refused." The build of `f3e5bc5`: "0 granted, 1 already admin" |
| Novac test webhook (Vercel request log) | `POST /api/v1/webhooks/novac` at 22:18:50, 23:16:50, 23:18:10 and 23:24:05 UTC on 15 December and 00:02:15 UTC on 16 December, each answered `200`. The log gives the country (US), not the sender's address |
| Live pages after `f3e5bc5` | `/project`, `/help`, `/privacy` answer 200. The three names are on `/project` and in the structured data, the support inbox is on `/help` and `/privacy`, no placeholder text remains, and `/llms.txt` lists `/feedback`. `/project` screenshots at 1440 and 390 px inspected (byline and Team section) |
| Feedback in production (15 December, `61ebdeb` and `336b32b`) | Build log "applied 0007_feedback.sql". `/feedback` 200; CSV signed out 401; cross-origin POST 403; an invalid role 422. Signed in as the public sample admin: the sample notice, no CSV link or status buttons, CSV 403 |
| Google sign-in in production (15 December) | Sign-in and sign-up show Continue with Google with the sample accounts still listed; `/api/v1/auth/google/start` answers 303 to Google with the registered redirect URI, scope `openid email profile`, state and nonce. The account owner then signed in with Google |
| Full suite before the sample-staff change (15 December) | 31 files, 230 of 230 (375 s) |

## Run of 15 December 2026, evening (presentation pass, commit `7b00f3f`)

The homepage kitchen preview, sign-in without Google, one sign-up prompt on the homepage, the /project opening and summary, and Novac named on the kitchen pages. Local, on this machine, at about 23:00 WAT.

| Command | Result |
|---|---|
| `npm run judge` | **All 20 gates passed**: typecheck, lint, **215/215 tests** on real PostgreSQL, and all 17 claims. The 14 new tests are in `tests/unit/kitchen-example.test.ts`. Timings (60 s, 225 s, 518 s) are longer than the earlier run because a production server and browser captures ran at the same time |
| `npx vitest run tests/unit/kitchen-example.test.ts` | 14/14. The example plan is checked at 00:30, 06:59, 07:00, 09:00, 11:58, 12:00, 15:00, 18:59, 19:00, 21:00 and 23:30 WAT: three batches, nothing at risk, 28 paid plates equal to the plan's paid portions, and every batch and pickup after the visitor's clock. The day label is "today" before 19:00 and "tomorrow" from 19:00. The real plan is used only when it has batches and nothing at risk |
| The example printed at nine simulated times | 07:00 gives batches 07:25 to 08:10 with the first pickup at 07:45; 12:02 gives 12:30 to 13:15, first pickup 12:50; 18:59 gives 19:25 to 20:10; 19:00 and 23:15 give tomorrow 11:25 to 12:10, first pickup 11:45; 00:30 and 06:59 give the same times today |
| `tsx scripts/docs-generate.ts --check` | "All 7 generated files match PROJECT_MANIFEST.json." |
| `npx next build --webpack` (font mock as in the earlier run) | exit 0 |
| `next start`, then HTTP checks | `/` shows the "Illustrative example" badge, "Example kitchen · tomorrow" and the note that only payments verified with Novac count as paid plates; the old "Nothing can start now" text is gone. The homepage's footer sign-up box is hidden; `/how-it-works` still has it. `/auth/sign-in` and `/auth/sign-up` have the email form and no Google button, notice or divider. `/project`, `/project.json`, `/llms.txt`, `/llms-full.txt`, `/sitemap.xml`, `/robots.txt`, `/for-vendors` and `/how-it-works` return 200 with the expected content types. `/project.json` equals `PROJECT_MANIFEST.json`, `/llms.txt` equals the repository file, and `/llms-full.txt` contains the new opening and the 30-second summary |
| Chrome (DevTools protocol, device emulation) at 1440, 390 and 360 px | No horizontal overflow on `/`, `/project` or `/auth/sign-in`. At 360 px the example's batch rows wrap onto two lines but stay readable. The first capture showed blank dish photos because lazy images had not loaded; a capture with a longer wait showed them |

Not checked here: the homepage while the sample kitchen has an on-time plan (daytime in production). That branch renders the same component as before with the real figures, and `hasActionablePlan` decides between the two (unit-tested).

## Run of 15 December 2026 (project overview, manifest and discoverability)

The documentation layer: `PROJECT_MANIFEST.json`, the documents built from it, the /project page, /project.json, /llms.txt, /llms-full.txt, Schema.org data, the sitemap and robots.txt. Local, on this machine.

| Command | Result |
|---|---|
| `npm run judge` | **All 20 gates passed**: typecheck (8 s), lint (26 s), **201/201 tests** on real PostgreSQL (92 s), and all 17 claims, including the new documentation claim (17 tests in `project-docs.test.ts`, `project-routes.test.ts` and `discoverability.test.ts`) |
| `tsx scripts/docs-generate.ts --check` (the first half of `npm run docs:check`) | "All 7 generated files match PROJECT_MANIFEST.json." |
| `npx next build --webpack` | exit 0. `/project.json`, `/llms.txt`, `/llms-full.txt`, `/sitemap.xml` and `/robots.txt` prerendered as static. This machine could not reach fonts.googleapis.com (TLS handshake failure), so the local build used Next's `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` hook with a stand-in stylesheet kept outside the repository; Vercel builds with the real fonts |
| `next start`, then HTTP checks | `/project` 200 `text/html`, one `h1`, canonical `/project`, 39 `<details>` sections in the server HTML; `/project.json` 200 `application/json; charset=utf-8`, valid JSON; `/llms.txt` 200 `text/plain; charset=utf-8`, byte-identical to `llms.txt`; `/llms-full.txt` 200 `text/plain`; `/robots.txt` and `/sitemap.xml` as written; every public marketing page has its canonical link, one JSON-LD graph (WebSite, Organization, SoftwareApplication, Article, SoftwareSourceCode) and the footer link to /project |
| Chrome (DevTools protocol, device emulation) at 1440, 390 and 360 px | /project renders with no horizontal overflow at 390 and 360 px; the station labels in the planner figure were shortened after the 360 px check showed them truncated. The homepage was captured at 1440 px and is unchanged apart from the footer link |

## Run of 12 December 2026, evening (submission readiness, commit `e3fd269`)

Events and catering, the non-destructive sample-data refresh, the concurrent-checkout fix and the regression suite. Browser and HTTP checks were run with scripts kept outside the repository (Chrome DevTools Protocol and `fetch`); every Novac payment below used Novac's documented success test card in test mode.

Local (this machine, embedded PostgreSQL, `novac_sandbox`):

| Command | Result |
|---|---|
| `npx vitest run --project unit` | 13 files, **106/106 passed** |
| `npx vitest run --project integration` | 12 files, **78/78 passed** (349 s, with the machine at 100 % CPU from other programs). Includes `events.test.ts` 10/10, `demo-refresh.test.ts` 3/3 and the new T13b |
| T13b with the fix removed | **Fails** (the second and third concurrent checkouts get no address); passes with the fix restored |
| An earlier full run on the same code minus the checkout fix | 25 files, 183/183 passed. One later full run was stopped after 100 minutes: it had stalled in its first file while other programs held the CPU at 100 %; the per-project re-runs above passed |
| `npx tsc --noEmit`, `npx eslint .` | exit 0 on the committed code |
| `npm run judge` (after the production checks) | **All 19 gates passed**: typecheck (29 s), lint, **184/184 tests** on real PostgreSQL (376 s), and all 16 claims, including the new Events, sample-refresh and several-tabs checkout claims. The lint time it printed (16,320 s) includes hours when this computer was asleep, so it measures nothing |
| `npm run build` | exit 0 locally before the `Server-Timing` change; Vercel built the final commit |
| `npm run demo:refresh` twice on the local sample tenant | "refreshed (0 day(s) added, 0 fixture order(s))", then "up to date" |
| Events journey in Chrome (`http://192.168.0.131:3000`) | 14/15 at first: the one failure was the script expecting a naira amount before any quotation existed. The first attempt had found a real defect: the enquiry page crashed on the LAN address because `crypto.randomUUID` only exists on secure origins; fixed in `src/lib/cart.ts` |
| HTTP race checks, local Novac sandbox (before the fix) | Last-capacity race and idempotent holds passed, but four simultaneous checkouts left the one attempt `UNKNOWN` with no checkout address for anyone, and three tabs produced `PAY1 UNKNOWN` plus `PAY2`. After the fix: **8/8**: one attempt `CHECKOUT_PENDING`, every request answered 200 with the same address |
| Concurrent verification after a real test payment, local | **8/8**: six verify calls at once all answered `VERIFIED`; one attempt, one timeline event, one ledger line (`CDN-SCJ4-JKHR-PAY1`) |

Production (https://cadenro.vercel.app, deployment of `e3fd269`). The build log shows "Applied 1 migration(s)" (0006), "Sample tenant 5:novac_sandbox already loaded; leaving its orders as they are" and "Sample data top-up for 2026-12-13: refreshed": nothing was reset or deleted.

| Check | Result |
|---|---|
| `npm run e2e:smoke` | **81/81 passed, 2 mock-only skipped**. `CDN-E2RM-W0YN-PAY1` paid and verified; `CDN-ZM33-GV59-PAY1` left unpaid stayed unpaid and was cancelled |
| Events journey in Chrome (two fresh profiles) | **15/15**. Storefront "Request event catering", sign-in back to the form, enquiry `EVT-HXX1-X8S2` (30 × Jollof rice & chicken), kitchen capacity check "Fits: the kitchen can have it ready for 12:15 WAT", quotation sent, seen by the customer after 4.1 s without reloading, accepted (order `CDN-199M-RWVW`), paid on Novac's page (₦54,000), verified, "Booked and paid" / "Confirmed", and the order on the kitchen's orders for 14 December. No horizontal overflow at 390 px |
| Meal journey in Chrome | **19/19** (`CDN-0C2R-77TC`): "Checking payment" on return, verified, prepared, ready, code, handover answered in 0.3 s, second scan refused in 0.3 s, Collected |
| HTTP race checks (`quickbite`, tester accounts; every hold cancelled afterwards) | **8/8**: six simultaneous holds for 7 of a 12-unit window, exactly one 201 and five `CAPACITY_CONFLICT`; the same Idempotency-Key five times, one order; checkout four times at once with one key, and three tabs with different keys, one attempt each and the same address for every request. The window read 12/12 available afterwards |
| Concurrent verification after a real test payment | **8/8** (`CDN-J7XP-DGH8-PAY1`): six verify calls at once all `VERIFIED` in about 1 s each; one attempt, one timeline event, one ledger line |
| Novac's own records (server-side verify, personal fields redacted) | `CDN-199M-RWVW-PAY1` ₦54,000 fee ₦810, `CDN-0C2R-77TC-PAY1` ₦500 fee ₦7.50, `CDN-J7XP-DGH8-PAY1` ₦1,500 fee ₦22.50, `CDN-E2RM-W0YN-PAY1` ₦1,700 fee ₦25.50: each `successful`, `channel: card`, `transactionType: sale`, `domain: test`, card digits empty |
| Page sweep (`sweep.mjs`, now 32 pages including `/app/events`, `/app/events/new` and `/vendor/events`) | **32/32 clean**: HTTP 200, no block element inside a paragraph, no console errors |
| Regression (`regress.mjs`) | **20/20** |
| Nav highlight (`navcheck.mjs`) with the new Events tab | Aligned on direct load and after navigation |
| Webhook delivery | **None observed.** Vercel's request log for 15:23 to 15:31 UTC has no request to `/api/v1/webhooks/novac` after the test payments at 15:27, 15:29 and 15:31, although Novac retries three times at 5-second intervals. The webhook URL is not active in the Novac dashboard yet. Every payment was verified by Cadenro's own server-side check |
| Pickup confirmation timing (browser resource timing and `Server-Timing`) | Warm instance: validate 360 ms in total with 43 ms in the handler; redeem 328 ms in total with 67 ms in the handler. About 0.3 s is the round trip from Nigeria through Vercel's London edge |
| Cold start (`curl` from this machine after several idle hours, 20:13 UTC) | First request **2.84 s** in total, of which **795 ms** in the handler (`Server-Timing` marked it the first request on a new instance: process start plus the first database connection) and 0.58 s to connect. The next two requests: 1.04 s and 0.96 s in total, 11 ms in the handler. Functions run in Vercel's Washington region (`iad1`) behind the London edge (`lhr1`). The 3 s and 5.5 s "Confirming…" waits seen on 11 December fit a cold instance plus a slow mobile connection; the handler itself is not the slow part |

## Run of 12 December 2026 (independent QA audit fixes, commit `70ce9ee`)

**Correction to earlier entries.** Until 12 December, the hosted smoke run entered no card in Novac test mode. Its references (every "real Novac test reference" from 11 December below, starting with `CDN-HW7H-65AP-PAY1`) verified only because Novac's test environment marks a checked, unpaid checkout `successful` with no payment channel. They show that the checkout was created and that Cadenro's flow ran, not that a payment was made. Payment evidence starts with the references in this section.

Local (this machine, embedded PostgreSQL):

| Command | Result |
|---|---|
| `npx vitest run --project unit tests/unit/novac-provider.test.ts` | 15/15 passed, including "treats 'successful' with no payment channel as not paid" |
| `npm run test` (unit) | 106/106 passed |
| `npx vitest run --project integration tests/integration/novac.test.ts tests/integration/payments.test.ts` | 24/24 passed, including "a 'successful' answer naming no payment channel … leaves the order unpaid" and "the background poll leaves a checkout alone for its first minutes" |
| `npm run lint`, `npm run build` | exit 0 |
| `npm run e2e:smoke` against `http://localhost:3000` in `novac_sandbox` | 81/81 passed, 2 mock-only skipped. Card-paid `CDN-GGCM-262E-PAY1` verified; unpaid `CDN-0D5Y-JDW6-PAY1` stayed PENDING/HELD (`successful_without_channel`) and was cancelled |
| `npm run judge` | Typecheck ✓, lint ✓. Tests 169/170: "lists and clears kitchen notifications without touching the same person's student updates" failed while the machine also ran browser sweeps (the test stage took 5,551 s). The judge's temporary report was deleted, so the exact error was not kept |
| `npx vitest run --project integration tests/integration/vendor-notifications.test.ts` | 1/1 passed (12.8 s) |
| `npx vitest run` (unit and integration, re-run on a quiet machine) | **23 files, 170/170 passed** (46.7 s) |
| `npm run judge` (re-run on a quiet machine) | **All 17 gates passed**: typecheck (7 s), lint (19 s), 170/170 tests on real PostgreSQL (44 s), and all 14 claims. The earlier run took 69 s, 232 s and 5,551 s for the same steps |

Production (https://cadenro.vercel.app, deployment of `70ce9ee`; the build log shows the sample tenant rebuilt as version 5):

| Check | Result |
|---|---|
| `npm run e2e:smoke` against production | **81/81 passed, 2 mock-only skipped** (wrong-amount checks need the simulated provider). `CDN-3SKW-JQKA-PAY1` paid with Novac's success test card; Novac reports `channel: card`, fee ₦25.50, `sale`. Verified, allocated, planner paid demand up by the order's size, prepared, ready, redeemed once (201), second scan 409 `ALREADY_COLLECTED`, another student 404, ledger CSV row with `novac_sandbox`. `CDN-WS6Q-J7QE-PAY1` left unpaid: Novac answers `successful` with no channel; Cadenro kept PENDING/HELD and the cancel returned 200 |
| QA issue 1: unpaid checkout turning paid | Fixed. See the smoke row above and `docs/NOVAC_INTEGRATION.md`, "Observed sandbox behaviour", for the raw responses of `CDN-8RKS-3WK9-PAY1` and nine other references |
| QA issue 2: React #418 and nested paragraphs (`sweep.mjs`: server HTML scanned for block elements inside an open `<p>`, then each page loaded in Chrome with console errors recorded, 11 public, 8 student and 9 kitchen pages) | Before: 9 public pages failed (footer paragraph nesting, "Minified React error #418"). After: **28/28 pages clean**, 0 nested blocks and 0 console errors |
| QA issue 3: cancelled checkout wording | Reserved and cancelled as `student2`: before cancelling the page shows "Pay for your order", "Total to pay" and the test-card notice; after cancelling it shows "Order cancelled" and "Order total" only (order `55ce9e25-…`) |
| QA issue 4: jollof price in the homepage film | The film shows "₦1,800 · ready in 15 min", the same as Riverside Rice Corner's menu; ₦2,500 no longer appears |
| Nav highlight (`navcheck.mjs`) | Highlight and active link at the same position on direct load (`/app`, `/app/marketplace`) and after clicking "Find food" |
| `regress.mjs` (search, filter, sign-in routing, invalid pickup codes, 390 px overflow) | **20/20 passed**: 10 kitchens listed; "amala" keeps Sunrise and drops Riverside; a nonsense search shows the empty state; "Grill" narrows 10 to 3; student routed to `/app`, owner to `/vendor`; three forged codes rejected 422 `TOKEN_INVALID`; no horizontal overflow on 10 pages at 390 px |
| Browser journey, cancel (`journey.mjs … cancel`, fresh profile) | **8/8 passed.** Dish added signed out, cart kept across sign-in, slot offered, `CDN-8ZXC-SJW3` reserved and cancelled, server UNPAID, and Novac has no record of the reference |
| Browser journey, paid, run 1 (`CDN-A6MW-PTAM`) | The step "Redirected to Novac's hosted checkout (test environment)" failed: the script read the page 3.5 s after the redirect, before Novac's test-environment banner rendered (the screenshot taken a moment later shows it). The script now waits for the banner. The card payment completed, then the run was stopped by hand. The order is VERIFIED and ALLOCATED; Novac reports `channel: card`, fee ₦7.50, `sale` |
| Browser journey, paid, run 2 (`CDN-2PKH-69WN`) | **17/19.** Everything through the pickup preview passed, including "Checking payment" on return and verification by the server. "Handover recorded once" and "Second use of the same code is refused" failed: the pickup screen still showed "Confirming…" 3 s and 5.5 s after the click, so the second code could not be entered. The server did record the handover (201 in Vercel's request log) and the student's order shows Collected. Vercel's logs on this plan do not record durations, so the cause of the slow answer is not established; a cold-starting function is likely |
| Browser journey, paid, run 3 (`CDN-4S4Z-ZXKA`; the script now waits up to 30 s for each answer and reports the time) | **19/19 passed.** Novac's hosted page with its test banner; "Checking payment" on return; verified; kitchen board, preparing, ready; student sees the pickup code; handover answer shown after 0.1 s; second scan refused ("Already collected") after 0.2 s; student's order shows Collected. Novac reports `channel: card`, fee ₦7.50, `sale` for runs 2 and 3 |

## Run of 11 December 2026 (Novac test mode, reliability fixes, brand and motion, Google sign-in)

| Command | Result |
|---|---|
| `npm run lint` (`eslint .`) | exit 0, no output |
| `npm run typecheck` (`tsc --noEmit`) | exit 0 |
| `npm run test` (unit) | 10 files, 89 tests passed |
| `npm run test:integration` (real PostgreSQL) | 8 files, 59 tests passed (143.8 s) |
| `npm run build` | exit 0; `/api/v1/auth/google/start` and `/callback` compiled |
| `npm run db:migrate` (local) | applied `0004_google_identities.sql` |
| Hosted `npm run e2e:smoke` against https://cadenro.vercel.app with `PAYMENT_MODE=novac_sandbox` | **77/77 passed, 3 mock-only skipped** (reasons printed). Real Novac test reference `CDN-HW7H-65AP-PAY1`: checkout created on `checkout.novacpayment.com`, verified by Cadenro and allocated, re-verification idempotent, planner paid demand 28 → 29, collected once, duplicate scan rejected (409), ledger CSV row carries the reference and `novac_sandbox` |
| Hosted `npm run e2e:smoke` in mock mode (before the switch) | 84/84 passed |

New test files and counts in this run:

- `tests/unit/planner.test.ts`: 11 tests. Includes the 12:20 vs 12:25 finish regression, the freshness slide and non-overlapping late slots.
- `tests/unit/upcoming.test.ts`: 6 tests (pickup ordering).
- `tests/unit/cart-reconcile.test.ts`: 8 tests (stale cart).
- `tests/unit/milestones.test.ts`: 4 tests (student milestones).
- `tests/unit/novac-provider.test.ts`: request shapes, amount conversion, response parsing and the nonce.
- `tests/unit/google-oauth.test.ts`: 19 tests covering:
  - the sealed attempt cookie;
  - state comparison;
  - the authorization URL;
  - ID token claim checks for issuer, audience, expiry, issued-at, nonce, subject and verified email;
  - the code exchange with a stubbed token endpoint;
  - the configuration states.
- `tests/integration/novac.test.ts`: Novac's documented responses with **mocked** HTTP, on real PostgreSQL.
- `tests/integration/google-accounts.test.ts`: 6 tests on real PostgreSQL covering:
  - creating an account on first sign-in, and returning the same account afterwards;
  - no password sign-in for Google-only accounts;
  - no takeover of an existing password account;
  - disabled accounts;
  - six concurrent first sign-ins converging on one user.

Re-run later on 11 December, after the brand film loop and the "Supported by" marquee:

- `eslint .` exit 0;
- `tsc --noEmit` exit 0;
- unit 10 files, 89 tests passed.
- The first of the two commits (Google sign-in, brand, motion, home page) was also typechecked alone in a clean checkout, with exit 0, so it builds without the second.

**Production check after deploying those two commits:**

- The preview built cleanly and applied migration 0004.
- The hosted smoke run against https://cadenro.vercel.app then stopped after 18/18 passing checks, because the planner API returned 500 for that day's service day. The log read "planner bug: overlapping batches on station …".
  - **Cause:** two orders marked preparing on the same station a few minutes apart become two overlapping started batches. The new overlap check treated that real kitchen state as a planner fault.
  - **Fix:** started work may overlap; only batches the planner places must be clear of everything else.
  - **Regression test:** `planner.test.ts` ("accepts started work that overlaps on one station"). It fails with the production error on the old code and passes on the fix (12/12).

- After the hotfix (deployment `16f1285`): hosted smoke **77/77 passed, 3 mock-only skipped**, with a real Novac test reference `CDN-PFXR-AJXR-PAY1` that was verified, cooked, collected once and written to the ledger.

**Kitchen Orders overview (same day):**

- `tests/unit/order-board.test.ts`: 8 tests covering tabs and counts, holds kept out of paid tabs, old filter names, search, measured prep time, paging and elapsed labels. All pass.
- `tests/integration/vendor-notifications.test.ts`: 1 test on real PostgreSQL (the bell lists and clears only kitchen notifications). Passes.
- With a sample owner session on a local production build, `/vendor`, `/vendor/orders`, `/vendor/orders?filter=holds`, `/vendor/kitchen` and `/vendor/planner` all returned 200. Screenshots at 1440, 1024 and 390 px were inspected.
- After deploying the Orders overview (`63966a3`): hosted smoke **77/77 passed**, including owner and pickup staff loading `/vendor/orders` and a real Novac test reference `CDN-B1X8-KCPQ-PAY1`.
- Route loading state (`BrandLoader`): six frames frozen at 0–800 ms with the Web Animations API from the compiled CSS were inspected. The stages light up in drawing order and the dot lands at about 300 ms.
- Smart Slots: `tests/unit/smart-slots.test.ts` 4 tests pass. Unit total 12 files, 102 tests. A sample cart seeded in local storage showed "Recommended" on the earliest open window and "Filling up" on a window with 6 of 30 left, with the same labels on the storefront.
- After deploying Smart Slots (`2ab2d3c`): hosted smoke stopped at **76/77**. "Kitchen role is redirected away from manager pages" returned 200 instead of a redirect.
  - **Cause:** the route `loading.tsx` added in `dbb8a36` streams a 200 before the page's role check can redirect.
  - **Fix:** remove the route loading files (see `DECISIONS.md`).
  - The re-run after the fix is recorded below.
- The first local build returned 500 on vendor pages: the server shell read the icon map from a client-only file. This was fixed before commit by moving the map to a shared module.

- Re-run after removing the route loading files (`2720b36`): hosted smoke **77/77 passed**. The kitchen role is redirected (307) and the real Novac test reference is `CDN-FA5S-52QG-PAY1`.
- Supporter logos (`6e5a5c4`):
  - `/logos/nacos.png`, `/logos/heyfood.svg` and `/logos/novac.svg` are served with status 200 and the right content types.
  - Hosted smoke **77/77 passed**, with Novac test reference `CDN-S9JN-XP9V-PAY1`.
- Food-forward redesign of the landing page, student home and marketplace (see `DECISIONS.md`):
  - `tests/unit/category-tiles.test.ts`: 2 tests. Unit total: 13 files, 104 tests, all passing.
  - Integration suite on real PostgreSQL: 9 files, 60 tests, all passing. Typecheck and lint clean.
  - Pushed in two batches.
    - Batch 1 (`a50b4bb`: student home, marketplace, tiles, phone nav) typechecked, linted and passed the unit suite on its own.
    - Hosted smoke after batch 1: **77/77 passed**, with Novac test reference `CDN-9D2A-6PVQ-PAY1`.
  - Local production build compiled.
  - Screenshots inspected: landing at 1440 and 390 px, student home at 1440 and 390 px (including the raised cart tab), and marketplace at 1440 px.
  - Not exercised in a browser here: tapping "Add" on the new tiles. The button is the same component as on the storefront, with only its styling and layout options added.

- Batch 2 (`86dcb73`, landing page): hosted smoke **77/77 passed**, with Novac test reference `CDN-TSV2-DV50-PAY1`. The live HTML serves the new hero and keeps "Kitchens taking pre-orders".
- Kitchen home redesign and NACOS-style motion:
  - Typecheck and lint clean; unit suite 13 files, 104 tests, all passing; local production build compiled.
  - Inspected: `/vendor` at 1440 and 390 px (sample owner session) and `/vendor/orders` order cards.
  - Inspected: landing hero frozen with the Web Animations API at 0, 150, 400 and 700 ms. The tagline enters first, then the headline, the sentence, the plate and the three live-figure blocks in turn.
  - After the push (`efad00e`, `0b7c6a1`): hosted smoke **77/77 passed**, with Novac test reference `CDN-4P0Y-J7GH-PAY1`. The live HTML serves the entrance classes, "Live on Cadenro" and "Back to top".
- Owner's food photos, three kitchens on the homepage, "Powered by" removed:
  - Typecheck and lint clean; unit suite 13 files, 104 tests, all passing; local production build compiled.
  - **Landing:** inspected at 1440, 900 and 390 px.
    - The closing band shows the jollof photo. At 1440 px it fills the right side, with the text on the dark side; on a phone it sits above the text.
    - The live figures read 2, 7 and 29 instead of 0. The count-up now drops to 0 only once counting starts.
    - The kitchens section shows up to three cards with "See all kitchens".
  - **Kitchen home (`/vendor`):** inspected at 1440 and 1280 px.
    - The header photo had been pushed to the top left, because the component's own `relative` overrode the caller's `absolute`. It now sits in the bottom-right corner, clear of the date picker.
    - Jollof and moi moi dish tiles show their photos.
  - **Student home (`/app`):** inspected at 1440 px with the moi moi hero.
  - **After the push (`bf7e426`):**
    - Hosted smoke **77/77 passed**, with Novac test reference `CDN-V7GW-FM5V-PAY1`.
    - Production serves the jollof photo (200, `image/webp`) and "See all kitchens", and no longer contains "Powered by".
- Ten sample kitchens, new footer, header trimmed, Novac named in the payment copy:
  - Typecheck and lint clean; unit suite 13 files, 104 tests, all passing.
  - Integration `demo-reset.test.ts` passes (2/2) against real PostgreSQL after updating it to count all sample kitchens. The full integration run before that update had failed only those two assertions ("expected 8 to be 2"), since the seed now has more kitchens.
  - `npm run demo:reset` on the local database: "Seeded sample tenant v3 … 9 paid orders, 1 ready, 1 live hold".
  - Local production build compiled. Inspected at 1440 px:
    - **Landing.** Header shows two links and one "Sample · Test payments" chip. Ten kitchens taking pre-orders; three on the page with "See all 10 kitchens". Dishes with photos lead the menu grid. The cooking plan reads "24 × Jollof rice & chicken, in 2 batches". The FAQ has "How do I pay?".
    - **Footer.** Also inspected at 390 px: sign-up box, "Payments by Novac · test mode", four link groups, "Back to top".
    - **Sign-up.** `/auth/sign-up?email=…` prefills the email field.
  - The live-figure "Dishes on today's menus" now counts every dish of every open kitchen, not just the three featured ones. That change passed typecheck and lint but was not rebuilt locally before the push.
  - **After the push (`1ca4ef0`):**
    - The Vercel build log shows "Sample tenant is 2:novac_sandbox, configuration wants 3:novac_sandbox … rebuilding the sample tenant, keeping accounts". Then "Rebuilt sample tenant 3:novac_sandbox" with all ten kitchens.
    - `/api/v1/vendors` lists ten kitchens.
    - Hosted smoke **77/77 passed**, with Novac test reference `CDN-MDWR-29XD-PAY1`.
    - The live homepage serves "See all 10 kitchens", "How do I pay?" and the new footer, and no longer contains the sample-figures note.

- Reviews, label removal, photo hero, judge (`2ffae9f`, `f88f8e6`):
  - `npm run judge`: typecheck and lint passed; **165 of 166** tests passed; all 14 README claims ✓. The one failure was `demo-reset.test.ts` hitting its 30 s timeout once the seed began walking five reviewed orders through the real flow; its timeout is now 120 s and it then passed 2/2 on its own.
  - `npm run novac:check` against Novac's test API: **6/6**. Initiate ₦1,500, nonce bound, duplicate reference refused, fractional amount refused, unknown reference `not_found`, second reference.
  - **Both production deploys failed.** Clearing the sample data deadlocked with live traffic ("deadlock detected" after 6.5 min and 28 s), so production kept serving the previous build.
- Deploy fix and live-run fixes (`e7a8731`):
  - The reset now waits at most 10 s for locks per try and retries up to 7 times.
  - Unit 105/105, including a new proxy test for the sign-in return path. Integration `demo-reset` and `reviews` 4/4 against real PostgreSQL.
  - **Production deploy Ready.** The build log shows "Sample data cleared", then "Seeded sample tenant v4 … 14 paid orders, 1 ready, 5 collected and reviewed, 1 live hold" with all ten kitchens.
  - Hosted smoke **77/77 passed**, with Novac test reference `CDN-3649-X32K-PAY1`. Three mock-only checks were skipped.
- Browser journeys on production (old build, fresh headless Chrome profiles, real clicks; screenshots kept outside the repo):
  - **Success, PASS.** Order `CDN-JS26-2TF1`: browse, add to cart, sign in, pick the 13:45 slot, reserve, then pay on Novac's hosted page with Novac's documented success card.
  - Back on Cadenro the order read "Checking payment" and showed as paid only after the server verified it.
  - On a second, fresh profile the kitchen owner landed on `/vendor`: Start preparing, Mark ready, then the student saw "Ready for pickup".
  - At the pickup desk the code was valid and the handover was confirmed. **The same code a second time was refused** ("Already collected").
  - **Failed card: NOT VERIFIABLE in Novac's test environment.** Order `CDN-WVF6-WKR2` was paid with Novac's documented decline card. Novac's page said "Payment Completed", and Novac's verify answered successful, so Cadenro recorded it as paid. Cadenro follows Novac's verify answer. The failure path is covered by the stubbed provider tests only.
  - **Abandoned checkout: NOT VERIFIABLE.** Order `CDN-TNQ8-97J1` opened Novac's page and left without paying. Novac settled it as successful about a minute later. A control order (`CDN-BBCB-TYJR`) that never opened Novac's page verified `VERIFIED_ALLOCATED` on its first check. This matches the note in `NOVAC_INTEGRATION.md`: Novac's test environment settles whole-naira checkouts on its own.
  - **Cancel before paying, PASS.** Order `CDN-5XTD-141A` showed "Cancelled… You were not charged", and the slot went back to 27 places.
  - **Retry, PASS.** Retrying a payment created no duplicate order.
  - **UI defects found, fixed in `e7a8731` and the next commit:**
    - The cart sign-in returned the visitor to `/app`, not the cart.
    - "Pay" was still offered while a payment was being confirmed.
    - A cancelled order's checkout still said "Pay for your order".
    - "1 portions" and "portion(s)".
    - A typo in the pickup instructions.
    - The transactions date filter overflowed by 10 px at 390 px.
  - The phone badge stack the run reported had already been removed (`2ffae9f`).
- Supporter logos and the student hero photo (next commit):
  - Six logos taken from each organisation's own website: GDG (gdg.community.dev), Chowdeck, Kilimanjaro, Chicken Republic (foodconceptsplc.com), NIFST, and the OAU crest from oauife.edu.ng.
  - orda.africa answered with a Cloudflare error, so Orda Africa stays a name.
  - Local production build; the landing serves all eight logo files. The strip and the student home were inspected at 1440 px and at 390 px.

**Not run:**

- **A real Google round trip.** No OAuth client exists yet. The local probe confirmed that, without one, `/api/v1/auth/google/start` and `/callback` answer 303 back to the auth page with `google=unavailable`.
- **The Novac webhook delivery from Novac.** The URL is not yet entered in the Novac dashboard.

## Environment

| Item | Value |
|---|---|
| OS | Windows 11 Pro 10.0.22621 |
| Node / npm | v24.18.0 / 11.16.0 |
| Framework | Next.js 16.5.1, React 19.3.1, TypeScript 6.0.3 |
| Database | PostgreSQL 18 via `embedded-postgres` 18.7.0-beta.19 |
| Test runner | vitest 5.1.2 (projects `unit` and `integration`) |
| Modes during smoke | `APP_ENV=development`, `DATA_MODE=demo`, `PAYMENT_MODE=mock`, `NOVAC_ADAPTER_IMPLEMENTED=false` |

Integration tests start their own disposable PostgreSQL cluster on port 54330 (`tests/integration/global-setup.ts`), apply all migrations from `db/migrations/`, and tear it down. They never touch the development database. The smoke test ran against `next start -p 3000` using the local development cluster on port 54329 after `npm run db:seed`.

## Commands and results

| Command | What it runs | Result |
|---|---|---|
| `npm run lint` | `eslint .` | exit 0, no errors or warnings |
| `npm run typecheck` | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) | exit 0 |
| `npm run test` | vitest `unit` project | 5 files, 33 tests passed (platform defaults, same-origin check and canonical-host redirect added on 10 December) |
| `npm run test:integration` | vitest `integration` project on real PostgreSQL | 5 files, 39 tests passed |
| `npm run test:all` | both projects | 10 files, 72 tests passed, 75.2 s (latest run after the product-experience overhaul) |
| `npm run build` | `next build` | exit 0 (rebuilt after the overhaul); every route dynamic except `/_not-found`; proxy (canonical-host redirect) compiled |
| `npm run e2e:smoke` | `scripts/e2e-smoke.ts` over HTTP against a running server | 81 checks, 81 passed, 0 failed; repeated through `http://127.0.0.1:3000`, an alias of the configured `localhost` URL, with the same result, which exercises the host-aware same-origin check; after the overhaul also 81/81 through `http://192.168.0.131:3000` (this machine's Wi-Fi address, used to check the site from a phone on the same network) |
| `npm run db:migrate` then `npm run demo:reset` | apply `0003_app_meta.sql`, wipe and re-seed the sample tenant | "Seeded sample tenant v2 for 2026-12-11: 9 paid orders, 1 ready, 1 live hold."; `/api/v1/vendors` then lists `riverside-rice-corner` and `sunrise-amala-spot` |

`npm run qa` chains lint, typecheck, test:all and build.

### Per-file test counts

| File | Tests | Scope |
|---|---|---|
| `tests/unit/config.test.ts` | 6 | fail-closed mode matrix (T37) |
| `tests/unit/money-time.test.ts` | 6 | integer kobo formatting/sums, WAT ↔ UTC, service-date boundary |
| `tests/unit/planner.test.ts` | 8 | T24, T25, determinism, started-batch preservation, ready stock, stations, missing prep rules, no over-assignment |
| `tests/integration/schema.test.ts` | 4 | CHECK constraints on budgets and slot counters, append-only audit trigger, prep-without-payment refused |
| `tests/integration/reservations.test.ts` | 9 | T03–T08, stale version, lead time, retry after expiry sweep, student cancel of unpaid hold |
| `tests/integration/payments.test.ts` | 11 | T09 (server side), T10/T11, T12, T12b, T13, T14a, T14b, T15, T16, T17, T33 |
| `tests/integration/fulfilment.test.ts` | 6 | T18, T19, T20, T21, T30, T38 |
| `tests/integration/catalog.test.ts` | 9 | T02 reads, T22 menu versioning half, T23 capacity edits, cross-tenant edits, service-day generation |

Concurrency tests (T03, T04, T06 concurrent key, T11, T15, T20) use `Promise.all` against the real cluster, not mocks.

## Smoke test (`scripts/e2e-smoke.ts`)

Separate cookie-jar sessions for a student, a kitchen staffer, pickup staff and the vendor owner. In order:

1. Public routes return 200 and the sign-in page lists the sample accounts; unknown route 404.
2. Anonymous access to student, vendor and admin areas redirects to sign-in; API returns 401.
3. Wrong password → 401. Student hold without `Idempotency-Key` → 422. Another student reading the order → 404.
4. Hold → checkout → `verify` before the provider has settled keeps the order `PENDING` (T09).
5. Mock provider settles (clearly labelled simulated page) → verify → `VERIFIED` / `ALLOCATED`; a second verify is idempotent and performs no new provider checks.
6. Kitchen sees the paid order; planner GET returns batches; pickup role is denied kitchen actions (403).
7. Preparing → stale version 409 → ready → student receives a durable ready notification.
8. Student fetches QR + manual code; a non-staff account is denied (403); pickup staff validates, redeems (201), replays the same key (200), duplicate without key → 409; order `COLLECTED`.
9. Owner exports CSV containing the PRIMARY ledger entry; kitchen role gets 403 on CSV.
10. Wrong-amount fixture leaves the order unpaid and `HELD` and opens an `AMOUNT_MISMATCH` support case visible in admin.
11. Every workspace page for every role renders with no `undefined`, `NaN`, `[object Object]` or Lorem ipsum in the HTML; kitchen is redirected away from manager-only pages.

## TRD §16 coverage

| ID | Scenario (short) | Status | Where |
|---|---|---|---|
| T01 | Auth roles redirect and scope; admin not self-granted | COVERED | smoke redirects/403s; `requirePlatformRole` has no self-grant path |
| T02 | Public menu omits inactive items; stale quote reconfirmed | COVERED | `catalog.test.ts`; `reservations.test.ts` stale version |
| T03 | Last portion race | COVERED (real DB) | `reservations.test.ts` |
| T04 | Last slot unit race across meals | COVERED (real DB) | `reservations.test.ts` |
| T05 | Multi-item rollback | COVERED | `reservations.test.ts` |
| T06 | Idempotency key replay/conflict | COVERED | `reservations.test.ts`; smoke replay |
| T07 | Client amounts ignored | COVERED | `reservations.test.ts` |
| T08 | Expiry releases once, DB clock | COVERED | `reservations.test.ts` |
| T09 | Return URL cannot confirm | COVERED | `payments.test.ts`; smoke step 4 |
| T10 | Untrusted webhook cannot confirm | COVERED (mock provider) | `payments.test.ts` |
| T11 | Concurrent webhook + poll → one receipt | COVERED (real DB) | `payments.test.ts` |
| T12 | Amount/currency/merchant mismatch quarantined | COVERED | `payments.test.ts` T12, T12b; smoke step 10 |
| T13 | Provider timeout on create | COVERED | `payments.test.ts` |
| T14 | Late payment reacquire / full → case | COVERED | `payments.test.ts` T14a, T14b |
| T15 | Expiry races verification | COVERED (real DB) | `payments.test.ts` |
| T16 | Stale failure after success | COVERED | `payments.test.ts` |
| T17 | Two successful attempts → excess case | COVERED | `payments.test.ts` |
| T18 | Kitchen transitions gated | COVERED | `fulfilment.test.ts`; smoke |
| T19 | QR preview/redeem, wrong vendor denied | COVERED | `fulfilment.test.ts`; smoke |
| T20 | Concurrent redemptions | COVERED (real DB) | `fulfilment.test.ts`; smoke replay/duplicate |
| T21 | Expired/revoked/rotated/rate-limited tokens | COVERED | `fulfilment.test.ts` |
| T22 | Cancellation preserves history; refund needs evidence | PARTIAL | menu-version half in `catalog.test.ts`; cancellation of unpaid hold in `reservations.test.ts`; refund-record functions have no automated test |
| T23 | Capacity edit below commitments rejected | PARTIAL | `catalog.test.ts` rejection and cross-tenant; "authorized rebook with consent" not implemented |
| T24 | Planner feasible 24 portions | COVERED | `planner.test.ts` |
| T25 | Planner infeasible 12 flagged | COVERED | `planner.test.ts` |
| T26 | Recompute preserves started; stale approval rejected | PARTIAL | started-batch preservation in `planner.test.ts`; stale approval (`inputHash`) implemented and exercised by the UI, no automated test |
| T27 | Forecast (P1) | NOT APPLICABLE | feature not started |
| T28 | AI tool scope (P1) | NOT APPLICABLE | feature not started |
| T29 | Cross-tenant denied | COVERED (application level) | `catalog.test.ts`, `fulfilment.test.ts`, smoke 404/403s; PostgreSQL RLS not used (app connects as one role) |
| T30 | Outbox retry without duplicates | COVERED | `fulfilment.test.ts` |
| T31 | Metrics match seeded ledger | PARTIAL | smoke checks CSV contains the verified payment; no assertion comparing dashboard totals to the fixture |
| T32 | Mobile/desktop, keyboard, states | PARTIAL | headless Chrome screenshots at 1440, 1024, 768 and 390 px (see "Visual QA"); keyboard order, 360 px and real devices not yet checked |
| T33 | Provider outage | COVERED | `payments.test.ts` |
| T34 | Real Novac sandbox | **BLOCKED** | no official contract or credentials; see `novac-contract.md` |
| T35 | Full cross-role flow | COVERED (HTTP) | smoke, separate sessions |
| T36 | No secrets/PII, CSV escaping, safe redirects | PARTIAL | smoke leak sweep and role-gated CSV; `toCsv` escapes formula prefixes; `safeNextPath` rejects external redirects; no dedicated secret-scan step |
| T37 | Mode mismatch fails boot; reset refuses pilot | COVERED | `config.test.ts`; `assertDemoEnvironment` guards reset |
| T38 | No-show stays paid, auditable | COVERED | `fulfilment.test.ts` |
| T39 | No duplicate release for one cancelled order | PARTIAL | expiry double-release covered by T08; explicit cancelled-order double-release test not written |
| T40 | Landing labels, no fake metrics, CTAs valid | COVERED (HTTP) | smoke page sweep; landing numbers come from live queries or cited sources |

## Visual QA (headless Chrome, 10 December 2026)

Taken with `chrome --headless=new --screenshot` against the production build. Chrome's headless window on Windows will not go below roughly 500 px wide, so phone captures used a local 390 px iframe harness behind a header-stripping proxy; signed-in pages were captured by injecting a demo session cookie through the same proxy.

| Page | Widths | Result |
|---|---|---|
| Landing | 1440, 390 | Pass after fixes: headline orphan removed, hero cards moved under the illustration on phones, kitchen preview explains at-risk plates instead of "no demand" |
| Menus (`/marketplace`) | 1440, 390 | Pass |
| Storefront | 1440, 390 | Pass after fixes: past windows hidden, banner stacks on phones |
| Sign-in | 1440 | Pass |
| Student home, orders | 1440, 390 | Pass |
| Vendor overview, kitchen board, planner | 1440 | Pass |
| Admin health | 1440 | Pass |

Smoke-script fix in the same pass: the ledger CSV check filtered by the service day's date, which is tomorrow once today's windows have passed; it now spans today through the service day.

### Second pass: product-experience overhaul (late 10 December 2026)

Same method, against the rebuilt production bundle on this machine. Before/after captures of the landing page were compared at 1440 and 768 px.

| Page | Widths | Result |
|---|---|---|
| Landing | 1440, 1024, 768, 390 | Pass after one fix: at 768 px the full navigation wrapped onto two lines, so the compact menu now applies below 1024 px. Marquee, live menu grid, three-step timeline, kitchen preview and FAQ render at every width |
| How it works, For kitchens (with planner playground) | 1440 | Pass; the engineering detail moved here from the landing page reads correctly |
| Storefront (`/vendors/riverside-rice-corner`) | 1440, 390 | Pass; "Sample kitchen" label, categories, windows |
| Sign-in | 1440 | Pass; "Try it with a sample account" disclosure |
| Vendor overview, kitchen board | 1440, 390 | Pass after one fix: both defaulted to today's date, which has no service day in the sample data, so the owner saw zeros; they now open on the next scheduled service day with a notice |
| Vendor planner | 1440 | Pass; grouped sidebar (Today / Plan / Manage) |

Landing-page text measured from the rendered HTML (words outside navigation and footer, `h2` sections): before 1,747 words in 13 sections with the word "demo" 26 times; after 914 words in 8 sections with "demo" 0 times and "sample" 8 times. The public reference site used as a presentation benchmark measured 844 words in 14 sections by the same script. The counts describe length only, not quality.

## Production deployment checks (10 December 2026, https://cadenro.vercel.app)

Run with `curl`, headless Chrome and the smoke script against the Vercel deployments of commits `9f91def` and `10e1a68` (Neon Postgres attached; `DATA_MODE` and `PAYMENT_MODE` left to their demo and mock defaults; `APP_URL` and `CRON_SECRET` set explicitly before the second).

| Check | Result |
|---|---|
| Vercel build (`npm run deploy:prepare && npm run build`) | Ready in 42 s; migrations applied, demo tenant seeded |
| `GET /` | 200; hero, "2 of 2 demo kitchens taking pre-orders right now", seeded dish grid (screenshot reviewed at 1440 px) |
| `GET /vendors/riverside-rice-corner-demo`, `/marketplace`, `/auth/sign-in`, `/for-vendors` | 200 |
| `GET /app`, `/vendor`, `/admin` signed out | 307 to sign-in |
| `GET /api/v1/vendors` | 200; two vendors, both `isDemo: true`, next windows for the seeded service day |
| `POST /api/v1/auth/sign-in` as demo student and as vendor owner | 200 with session cookie; `meta.mode` demo, `meta.paymentMode` mock |
| `GET /app` as student | 200, "Upcoming pickup" rendered |
| `GET /vendor` as owner | 200; overview, kitchen board and production plan rendered |
| `GET /vendor` as student (no membership) | not-found page, no vendor data |
| `GET /api/v1/jobs/run` without bearer token | 401 |
| Response headers | HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` present |
| `APP_URL=https://cadenro.vercel.app npx tsx scripts/e2e-smoke.ts` | First run (build `9f91def`): failed at check 13, "wrong password rejected" got 403, the same-origin bug described in `DECISIONS.md`. After the fix (build `10e1a68`): **81/81 passed** against the hosted instance |
| `GET cadenro-mu.vercel.app/vendors/x?d=1` (automatic hostname) | 308 to `https://cadenro.vercel.app/vendors/x?d=1`; `/api/v1/vendors` on the same hostname is served, not redirected |
| Sign-in POST with `Origin: https://cadenro.vercel.app` / `Origin: https://evil.example` | 401 wrong password (origin accepted) / 403 "Cross-origin request refused." |
| Domain follows production | After the push of `10e1a68`, `cadenro.vercel.app` and `cadenro-mu.vercel.app` both pointed at the new deployment with no manual step |

Not exercised on the hosted instance: the scheduled cron (first run 05:00 UTC the next day) and phone widths. Every scenario in the smoke suite (see "Smoke test" above) has now run against the hosted copy, so the verified-payment-to-pickup loop has executed there end to end.

## Outstanding failures

None of the executed checks failed. Outstanding gaps are the PARTIAL and NOT VERIFIED rows above plus the T34 external gate.
