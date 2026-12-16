# Decisions log

Dated record of choices, deviations from the PRD/TRD, and the evidence behind them. Newest first within each date.

## 2026-12-10

- **Project name is Cadenro.** The user renamed the product from the working name "Demanova" to **Cadenro** (the spec documents name the team Outlier; the team is Team Offscript). The spec documents in `docs/` still say Demanova; code, UI and new docs use Cadenro. Order references use the prefix `CDN-`.
- **Repository started from scratch.** The folder contained only the five spec files; there was no existing code, dependencies, database or migrations to preserve.
- **Stack: Next.js 16.5 (App Router, TS strict) + PostgreSQL via `pg` with hand-written SQL migrations.** Deviation from the TRD's proposed Supabase Auth + Prisma: no Supabase project or credentials exist, and the P0 invariants are easier to prove with explicit SQL transactions, row locks and CHECK constraints than through an ORM. Auth is scrypt passwords + opaque server-side sessions (HTTP-only cookie). Supabase remains a valid future hosting choice for the database.
- **Local database: `embedded-postgres` (real PostgreSQL 18 binaries).** No PostgreSQL or Docker is installed on the build machine. `npm run db:start` runs a persistent local server for development; integration tests start a disposable one per run. No SQLite anywhere.
- **Novac integration: BLOCKED, mock only.** No official docs or sandbox credentials were available. Nothing about Novac's API has been guessed. `PAYMENT_MODE=novac_*` is refused at boot while `NOVAC_ADAPTER_IMPLEMENTED` is false. See `docs/novac-contract.md`. The mock provider is labelled on every surface. T34 cannot pass.
- **Webhook ingress exists but trusts nothing.** `/api/v1/webhooks/novac` dedupes and records payloads and may only trigger independent verification. With no documented signature it can never confirm money.
- **Pickup unit = one meal portion** (TRD §5.1 default). An order of `q` portions consumes `q` units of its window.
- **Platform fee defaults to ₦0** (`PLATFORM_FEE_KOBO=0`). The order model carries a separate `fee_kobo` so a disclosed fee can be switched on later without schema change.
- **Allocation exceptions are support cases** of type `PAID_UNALLOCATED` rather than a separate `allocation_exceptions` table. Same information, one queue for operators. The order's `allocation_state` still goes `EXCEPTION → RESOLVED` explicitly.
- **Amount/currency mismatch is recorded as an `UNMATCHED` ledger entry** (money verified as received, not credited as the order's primary payment) plus an `AMOUNT_MISMATCH` case. The order stays `PENDING`. This keeps "money received" distinct from "order paid" as the TRD requires.
- **Collection-token lifetime** is `max(now + 30 min, promised_end + grace)`. The TRD's `min(..., 30 min)` would expire a code issued an hour before pickup; rotation is always available to the owner and revokes the previous code.
- **Started kitchen work is modelled from `PREPARING` orders**, not a separate `production_batches` table: each preparing order becomes a started batch (start = `preparing_at`, duration = the item's prep time) that the planner never moves. Approved plans are stored as JSON snapshots with the input hash.
- **Plan approval hash excludes the clock.** A plan goes stale when paid demand, capacity or kitchen state changes, not merely because a minute passed; placement itself still uses the current time.
- **Vendor-side notifications are delivered by the outbox worker** (at-least-once with dedupe keys); student-facing notifications are written in the same transaction as the state change so they can never be lost.
- **Development job ticker.** `instrumentation.ts` runs the job pass every 15 s under `next dev`. In production a scheduler must call `/api/v1/jobs/run` with the job secret. Correctness never depends on either: expiry and redemption are decided by DB state and clock inside each transaction.
- **Failed scan attempts are logged after the redemption transaction**, never inside it: logging inside blocked on the order lock the transaction itself held (FK check), which the T20/T38 integration tests exposed as a hang.

### Later on 2026-12-10 (UI and delivery phase)

- **Staff and admin mutations are Next.js server actions**; student commerce calls go through `/api/v1` route handlers with `Idempotency-Key` headers. Both paths call the same module functions, which re-check membership/role server-side; the UI layer only shapes form data and routes `?ok=`/`?error=` messages back. A JSON `POST /api/v1/auth/sign-in` exists alongside the form so API clients and the smoke test share the same cookie session.
- **Returning from checkout never marks anything paid.** The mock checkout page's actions settle the provider's own table and then *ask* the server to verify; the order page polls `POST /orders/:id/verify`, which also only triggers a server-side check.
- **Pickup QR is rendered server-side** as a PNG data URL by the collection-token route; the browser never computes or stores the token beyond displaying it.
- **Browser cart uses `useSyncExternalStore`** over `localStorage` (undefined until hydrated) rather than effects, to satisfy React's `set-state-in-effect` rule and avoid hydration flashes. The cart is advisory: the hold request carries only item ids, quantities and menu versions.
- **Demo credentials are shown on the sign-in page in demo mode only.** The seed refuses pilot mode, so the accounts cannot exist there (AGENTS.md: safe non-production mechanism).
- **Bug found by the HTTP smoke test, fixed and regression-tested:** `date + $3` with an untyped `pg` parameter raised "operator is not unique" in `loadDays`; now `$3::int`, with `tests/integration/catalog.test.ts` covering storefront reads, T22 and T23 (previously untested through the DTO layer).
- **Flaky assertion fixed:** the T21 tamper test replaced the last signature character with "A", which was a no-op ~1.5% of the time; it now flips to a different character deterministically.
- **No real-browser visual QA** in this environment at that point; recorded as a limitation rather than claimed. Superseded the same evening (below).

### Evening of 2026-12-10 (visual identity, visual QA, deployment prep)

- **The green "editorial commerce" palette was replaced** after the owner reviewed the site: a first-time visitor could not tell it was a food product. New tokens are tomato-stew red for actions, saffron for highlights, cream paper for the canvas and espresso brown for text; green is now reserved for semantic success badges. Headings use Fraunces (display serif) for a menu-board feel; body stays in Geist.
- **Food imagery is original inline SVG, not photographs.** No vendor has granted image rights, so every dish gets an illustration chosen from its name and category (`src/components/food-art.tsx`); `menu_items.image_path` remains the slot for permitted photos later. The hero is a composed spread of the same drawings.
- **Landing page restructured food-first:** live "on the menu today" dish grid from the published menus, three-step ordering explainer, kitchens section with the live dashboard preview, then the operational detail, evidence, planner and FAQ. All copy still avoids unmeasured claims; demo data stays labelled.
- **Visual QA ran in headless Chrome** (1440 px, and 390 px through an iframe harness because the headless window will not shrink below ~500 px on Windows). Signed-in pages were captured by injecting a demo session cookie through a local proxy. Defects found and fixed: headline orphan, hero cards covering the food on phones, kitchen preview saying "no demand" while 28 plates were at risk, storefront listing already-closed windows, banner squeezing the vendor name on phones.
- **Opportunistic job runner for serverless hosts:** `maybeRunJobs()` runs the idempotent job set at most every 20 s per instance from hot read paths (order polling, notifications, kitchen queue, workspace loads). Correctness never depended on timing; this keeps notifications and expiries responsive on hosts whose cron is daily. The cron and the dev ticker remain.
- **Vercel preparation without deploying:** `vercel.json` (build runs migrations and, in demo mode, the idempotent seed; daily cron), `POSTGRES_URL`/`VERCEL_URL` config fallbacks that never override explicit values, and `CRON_SECRET` accepted by the jobs route. Creating the project and database requires the owner's account, so deployment is recorded as prepared, not done.
- **Demo deployments need only a database.** The owner got stuck adding five variables in the Vercel dashboard, so `withPlatformDefaults` now defaults `DATA_MODE` to demo and `PAYMENT_MODE` to mock when unset, and in demo mode derives the pickup-signing and job secrets from the database URL (HMAC-SHA256; the URL already holds the database password, so nothing less sensitive is being protected by something more sensitive). Explicit values always win; pilot mode must be set explicitly and still refuses to boot without explicit, distinct secrets (`tests/unit/config.test.ts`). The fail-closed direction is preserved: a forgotten variable can only land on the simulated side.
- **Smoke-script correction:** the ledger CSV assertion assumed the service day equals today; after today's windows pass, the next service day is tomorrow while money is stamped today. The check now spans both dates. The app was correct; the test was not.

### Night of 2026-12-10 (deployment)

- **Deployed the demo to Vercel from the CLI** once the owner authorised the device with `vercel login`; the dashboard, not the code, had been the blocker. The Git-connected build of `9f91def` succeeded with only the Neon database attached, which is the "demo needs only a database" decision above working as intended.
- **Two hostnames, one deployment.** Vercel gives every project an automatic `<name>-<random>.vercel.app` hostname (`cadenro-mu.vercel.app`) in addition to the `<name>.vercel.app` domain. The build was auto-aliased only to the automatic hostname, so `cadenro.vercel.app` answered `DEPLOYMENT_NOT_FOUND` until it was pointed at the deployment with `vercel alias set`; `vercel domains add` then confirmed the domain is assigned to the project and should follow future production deployments. The next push is the test of that, and the result is recorded in `deploy-vercel.md`.
- **`CRON_SECRET` was set through the CLI** from a locally generated value piped straight into `vercel env add`, never echoed or written to disk. Without it Vercel's daily cron would receive 401 from the jobs route; the derived demo `JOB_AUTH_SECRET` still protects manual calls.
- **Evidence over claims.** The live checks are tabulated in `test-report.md`; the deployment is recorded as a hosted demo, not a pilot, and nothing about Novac changed (still BLOCKED, mock only).
- **First hosted smoke run found a real production bug, fixed in two layers.** Vercel's `VERCEL_PROJECT_PRODUCTION_URL` is the automatic `cadenro-mu.vercel.app` hostname, so the derived `APP_URL` was that host and the CSRF check (`assertSameOrigin`, Origin must equal `APP_URL`) answered 403 to every cookie-backed API mutation made by a browser on `cadenro.vercel.app`; sign-in and vendor forms still worked because they are server actions with Next's own origin check, which is why the route probes passed. Fix one: `assertSameOrigin` also accepts an Origin equal to the host the request was addressed to (scheme included), which a cross-site page cannot forge, so any alias hostname works (`tests/unit/api.test.ts`). Fix two: `src/proxy.ts` redirects the other `.vercel.app` hostnames to the canonical URL in production, because cookies and the payment return URL are bound to one host and a visitor who starts on the wrong one would come back from checkout signed out (`tests/unit/proxy.test.ts`). `APP_URL` is now set explicitly to `https://cadenro.vercel.app` in the Vercel production environment so the canonical host is the one people are given. Lesson recorded: route probes are not a substitute for the mutation path; run the smoke suite against the hosted URL after every deployment.

### Late on 2026-12-10 (product-experience overhaul)

- **Team name is Offscript**, by the owner's decision. The product, README and project docs now say Team Offscript; the specification copies (`PRD.md`, `TRD.md`, `RESEARCH.md`, `DEMANOVA_MASTER.md`) keep their historical wording and were not edited.
- **Cadenro is presented as the product, not as a demo of one.** The owner's brief: a working website on our own concept, presented the way last year's winning entry (travidox.vercel.app) was, with that site used only as a presentation reference. So the word "demo" left the user-facing surfaces: `DATA_MODE=demo` with mock payments appears as one **Sample mode** badge, seeded kitchens are "sample kitchens" (fictional, shown until campus vendors go live), the sign-in page offers "sample accounts". Unchanged: the configuration is still fail-closed, checkout still says no real money moves, nothing claims a pilot, and the mock is still not a Novac integration.
- **Landing page cut from 13 sections and about 1,750 words to 8 sections and about 910 words.** Order: hero, ecosystem strip, today's menu, three steps, kitchen preview, kitchen tools, FAQ, final call. The engineering content (what counts as paid, mismatch handling, why nothing is oversold, evidence and sources, planner playground, "intelligence you can check") moved to How it works and For kitchens, still linked from the nav and footer. The headline stays food-first ("Hot food, ready when you walk up.") with the tagline as the eyebrow; the owner left the headline to our judgement.
- **Ecosystem strip shows partner categories, not logos.** No university, GDG chapter, payment provider or vendor has authorised its mark, so the marquee names the kinds of organisations the product serves and says logos appear as relationships are confirmed. The track pauses on hover and focus and is static under reduced motion.
- **Seed versioning for hosted rebuilds.** Renaming the sample tenant changed vendor slugs, and a deployment that had already seeded version 1 would otherwise keep the old names forever. `SEED_VERSION` lives in the seed module and is recorded in a new `app_meta` table (migration 0003); `prepare-deploy` seeds an empty database, leaves a matching version alone and otherwise runs the demo reset. A version bump therefore wipes the hosted sample tenant, acceptable only because that tenant is fictional and the reset refuses pilot mode.
- **Vendor pages open on the next service day when today has none.** The overview, orders and kitchen board defaulted to today's date; with the sample tenant seeded for tomorrow an owner saw zeros. They now fall back to the next scheduled service day and say so in a notice; an explicit `?date=` still wins.
- **Navigation.** The marketing nav switches to the compact menu below 1024 px (at 768 px the full nav wrapped onto two lines, found in the screenshot pass); the vendor sidebar is grouped into Today, Plan and Manage with plain labels (Collect, Pickup times, Money).
- **Images.** The owner will generate dish and hero images; `menu_items.image_path` remains the slot and the SVG illustrations stay as the fallback. No photographs were added in this pass.

### 2026-12-11 (sign-in hang and deploy reset)

- **Pages no longer wait for background jobs.** After sign-in, `/app` called `maybeRunJobs()` before rendering, and its payment poll checks up to 25 pending attempts one at a time with an 8-second provider timeout each. On 2026-12-10 around 19:37 UTC `/app` did not answer within 60 seconds on the hosted site while sign-in itself succeeded (measured with curl; Vercel logs were not inspected, so the poll is the likely cause, not a proven one). `maybeRunJobs()` now schedules the run with Next's `after()`, so it happens once the response is sent and the next read sees the results; outside a request (scripts, tests) it still runs inline. Opportunistic runs stop starting provider checks after 10 seconds and never overlap on one instance; the scheduler route has no budget.
- **A sample rebuild keeps accounts.** `resetDemo()` used to truncate every table, so the first deploy in Novac test mode (the seed key includes the payment mode) deleted every account and session on the hosted database, including people who had signed up. It now keeps `users`, `sessions` and `platform_roles` (nothing in them references tenant data) and clears the rest; the sample accounts are restored to their documented passwords. It refuses while any kitchen is not marked as sample data: the deploy script logs a warning and skips the rebuild, and the admin action shows the refusal.

### 2026-12-11 (Novac test mode, brand, motion, reliability, Google sign-in)

- **Novac is connected in test mode, from the official documentation only.** Two documented operations are used: initiate and checkout verify. Amounts go out as exact decimal naira from integer kobo, and are refused rather than rounded if not a whole number of kobo.
- **Webhooks are untrusted hints.** No signature is documented, so a webhook only ever triggers Cadenro's own verify call.
- **A successful verify must carry a per-attempt HMAC nonce in the checkout metadata before money is credited.** The verify response names no merchant account, and in the test environment it answered without checking the key. A success without the nonce is quarantined with a case. Evidence and contract: `NOVAC_INTEGRATION.md`.
- **Production runs `PAYMENT_MODE=novac_sandbox`.** Keys are sensitive Vercel variables for Production and Preview only. Live mode stays locked behind pilot data, live keys and `ENABLE_LIVE_CHECKOUT`.
- **Planner algorithm `edf-pack-then-slide/2`.** The previous single backward pass could report a later finish than the stations allow: a 24-portion fixture finished at 12:25 when 12:20 was feasible. The planner now runs three passes:
  - a forward earliest-deadline-first pass places each batch where it fits, and anything that would miss its deadline is marked late;
  - late batches are reserved the earliest remaining slot and reported as a risk with that exact earliest finish;
  - a backward pass slides planned batches as late as their deadline, the next batch and the availability window allow, so food is cooked as fresh as possible.

  Started work is still preserved. Regression tests cover both the 12:20 case and the freshness slide.
- **Upcoming pickup ordering.** The student home ranks active orders by standing: ready first, then upcoming or awaiting payment by pickup time, then overdue, then needs attention. Previously a later order could hide a sooner one.
- **Stale carts are reconciled, not trusted.** The saved cart is re-read against live menus. Price changes, unavailable items, paused kitchens and closed windows are shown with explicit fixes. A kitchen that no longer exists offers a rebuild against its current listing (matched by slug or name), and nothing changes silently.
- **Sign-in routing.** Without a `next` parameter, an account lands in its own workspace (kitchen staff in `/vendor`, support in `/admin`), and the workspace switch is always visible.
- **Mode language.** One copy source (`src/lib/mode-copy.ts`) names the inventory as sample or campus kitchens and the payments as simulated, test or live. "Demo" no longer appears to users.
- **Footer disclaimers removed at the owner's request.** The owner asked for "Not affiliated with Obafemi Awolowo University" and the sample-kitchen sentence to go, presenting the site as a working product. The mode badges and the "Sample listing" labels still mark fictional kitchens and test payments wherever they appear.
- **Logo.** The new mark is an original "C" in three segments (demand, preparation, collection) that closes on an amber dot (the handover), with a Geist Bold wordmark. It ships with a solid variant for 24 px and smaller. A script generates every asset (`scripts/brand/build_brand.py`); see `brand.md`. Nothing was taken from Travidox.
- **Technology strip instead of partner claims.** It shows the stack Cadenro actually runs on (later reduced to names only; see below). Sources: Simple Icons (CC0), Neon's brand kit, Novac's own logo marked "Payments · sandbox". The strip does not say "Trusted by" or imply any endorsement.
- **Motion without a new dependency.** The motion system is built from CSS tokens (140/240/320 ms, two easing curves), Tailwind animations and two small client components (Reveal, Bump). Enter animations use backwards fill so hover transforms still work. Everything is disabled under reduced motion. No payment or collection success is animated before the server confirms it.
- **Auth pages follow the reference layout.** A full-width top bar carries the back arrow and logo on the left and the switch link on the right, above a centered card. The layout was observed on travidox.vercel.app/signup at 1440 px; its phone layout never rendered in headless Chrome, so the narrow layout (prompt hidden below 640 px) is our own decision.
- **Continue with Google (OpenID Connect code flow).** Endpoints, the `iss` values and the rule to key on `sub` rather than email come from Google's OpenID Connect guide.
  - `state` and `nonce` are kept in a sealed, httpOnly, 10-minute cookie scoped to the Google routes.
  - The ID token comes straight from Google's token endpoint over TLS, authenticated with the client secret; Google's guide says such a token can be trusted without verifying its signature. Its claims are still checked: `iss`, `aud`, `exp`, `iat`, `nonce`, and `email_verified` must be true.
  - **A Google sign-in never links to an existing password account with the same email.** Cadenro does not verify email at password sign-up, so auto-linking would let someone who pre-registered a victim's address keep access. The person is told to sign in with their password instead.
  - Google-created accounts have no password, so `users.password_hash` became nullable (migration 0004), and password sign-in fails closed for them.
  - The feature is off unless both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. A half or malformed configuration disables the button with a reason instead of stopping the app from booting.
- **Brand film on the home page.** A looping 10-second SVG/CSS film replaces the static hero art:
  - scene one is a campus landscape where the mark assembles;
  - scene two is a phone that reserves a 12:15 pickup and then shows the ready screen.

  Its structure is modelled on the reference site's animated card, but every frame is original artwork. It pauses when off-screen, and under reduced motion it holds the first scene. A slot (`FILM_VIDEO`) takes a real clip later. Generated footage will not be presented as pilot footage.
- **"Powered by" strip, then a "Supported by" row.** The strip keeps Cadenro's real stack (Next.js, React, Tailwind, Postgres, Neon, Vercel, plus Novac when payments are not simulated), shown as names only at the owner's request; roles survive as tooltips.
  - The owner said on 2026-12-11 that NACOS OAU and GDG OAU back Cadenro; both scroll by name in a "Supported by" marquee above the stack strip.
  - The owner then named Chowdeck, Kilimanjaro, Chicken Republic, Heyfood, Orda Africa, NIFST and NAFDAC in quick succession. These are commercial brands, a professional institute and a federal regulator, and naming them on the public site tells judges and students that they back Cadenro.
  - They were first recorded but hidden (`confirmed: null`). Later on 2026-12-11 the owner answered a direct question: each has agreed in writing to back Cadenro itself, not only the Jam, and to be named on the site. They are now shown by name.
  - The team holds those written agreements; they are not stored in this repository. Remove any organisation whose agreement is withdrawn.
  - NAFDAC is not listed at all: naming the food regulator as a backer would read as product approval.
  - The owner also named the university's Dean of Student Affairs and Novac. The DSA is an OAU office, and the briefs forbid implying OAU endorsement without evidence, so it waits for written confirmation like the others. Both were included in that confirmation. Novac is also still credited in "Powered by" as the payment provider.
  - Logos stay off until each organisation supplies its own file, with permission to use it.
  - If an organisation's role is narrower than backing (for example, GDG OAU only hosting the Jam), the wording should change to match.
- **Declined: copying the reference site's partner list.** The owner asked for the reference site's "Trusted by industry leaders" organisations (NACOS OAU, CIN, GDG Quantitative Finance, Meta Trader, Exness, Armstocktrade, NSE/NGX). Most of them have no relationship with Cadenro, and listing them would be a fabricated endorsement. Only organisations the team confirms are listed.
- **Kitchen workspace frame and Orders overview (owner's reference: an "Orders Overview" restaurant dashboard).**
  - Laptop widths get a dark icon rail down the left edge and a 72 px top bar. The rail's logo cell is exactly as tall as the bar and carries the same hairline, so the two edges meet on one line. The active section is a filled brand circle; labels slide out on hover and focus. Phones keep the compact header and bottom tabs.
  - The top bar holds real controls only:
    - order search (reference, first name, item);
    - mode badges and the workspace switch;
    - a bell that lists the staff member's `vendor.*` notifications, with a "Mark all read" that leaves their student notifications alone;
    - an account menu.
  - `/vendor/orders` became the Orders overview. **Print** uses the browser dialog. **Export** downloads a new managers-only orders CSV: first names only, no pickup codes, formula-safe cells. Below are five KPI cards (paid orders, to start, preparing, average prep time and collected) and status tabs with counts.
  - The order cards have three sections (who and when | items | total and next step) divided by full-height hairlines.
  - **Differences from the reference, on purpose:**
    - No "Cancel order" button. Paid orders cannot be cancelled from the kitchen; "Cannot fulfil" opens the existing exception case, and refunds stay with support.
    - No table numbers. A ready order shows "Scan pickup code", because collection only happens through the code.
    - Average prep time is measured from the recorded preparing and ready times, and shows "–" until something has been through the kitchen.
    - Unpaid holds have their own tab and are never counted as orders.
- **Branded loading state, used only for real client-side waits.** The mark's three stages light in drawing order and the handover dot lands, on a 900 ms cycle. There is no minimum display time; it stays hidden for the first 120 ms; it is a still mark under reduced motion. It first shipped as route `loading.tsx` for the workspaces, which was a mistake:
  - A route-level Suspense boundary makes Next.js send 200 before the page runs, so a kitchen account opening a manager page got a client-side redirect instead of an HTTP redirect, and 404s became 200s. No manager data was sent, because the role check runs before any data loads.
  - The hosted smoke test caught it ("kitchen role is redirected away from manager pages", 200).
  - The loading files were removed. The loader now appears where the browser itself waits, such as the cart fetching pickup times.
- **Smart Slots.** Pickup windows in the cart and on the storefront are labelled from the same counters the server reserves against:
  - **Fully booked:** no places left.
  - **Closed:** places left, but ordering has closed.
  - **Not enough left:** fewer places than the portions in this order.
  - **Filling up:** a quarter or less left, and at least the last two places.
  - **Recommended:** the earliest open window with room to spare for this order. There is at most one.

  The labels are advisory: the atomic server-side hold still decides, so a label never promises a place.
  - "Recommended" uses capacity and time only. A planner-aware recommendation, which would check the kitchen's station load before suggesting a window, is deferred.
- **Supporter logos.** At the owner's request, logos are added from each organisation's own website and the source is noted in the code:
  - **NACOS:** the national lockup from the nacos.org.ng header (`img/NACOSS site.png`). The OAU chapter uses the national mark, captioned "NACOS OAU".
  - **Heyfood:** the header icon from heyfood.africa. Checked before use: no scripts or external references.
  - **Novac:** its official wordmark, already used in "Powered by".

  The other organisations stay as names until their official files are available. Scripted fetching of their sites was blocked in this session, and the organisations can supply the files directly. GDG OAU stays a name rather than Google's generic GDG logo, which could read as Google's own endorsement. Logos show in grey and take their colours on hover.
- **Food-forward redesign from the owner's references (2026-12-11).** The owner sent four reference designs and asked for a landing page that catches a first-time visitor by being plain and simple:
  - a yellow food landing page with torn-paper sections;
  - a "MoodEats" food-app home;
  - a "Pizzan" product grid;
  - a dark fine-dining page.

  All four are static images, so no interactions were observed.

  **What was taken:**
  - **Landing hero:** one saffron colour field, one headline, one sentence, one action and one big plate (our own illustration). Torn-paper seams between colour bands. Ingredient garnish only in wide-screen margins.
  - **Dish tiles:** round top-down plates on cream tiles, centred name, kitchen and price, with a working Add pill (Pizzan / yellow page).
  - **Student home and marketplace** (MoodEats):
    - "What are you hungry for today?";
    - category tiles with kitchen counts, also used on the marketplace;
    - full-width Add on dish tiles;
    - a strip of four promises;
    - a raised centre cart in the phone tab bar.

  **What moved:**
  - The brand film moved from the hero into "How it works", where it illustrates the steps.
  - The hero's three promise bullets were dropped: they repeated the three steps.
  - The two illustrative cards under the film were removed from the hero. Its live data (kitchens open, next pickup, plates left) stays in one chip.
  - "Powered by" moved below the kitchens list.
  - At the owner's request nothing else was dropped. The "Kitchens taking pre-orders" section stays.

  **What was not taken, because Cadenro has none of these and showing them would be false:**
  - star ratings, "% OFF" deals, delivery, "Support 24/7";
  - mood or "healthy" labels, which would be invented nutrition claims;
  - the references' food photography. Dishes keep our original illustrations until a kitchen grants permission for its own photos.

  The demo label stays on every sample dish tile. The fallback notice on the Orders overview now names today's date: the machine clock running ahead of West Africa Time had made "No service day today" next to Friday's date look contradictory.
- **Kitchen home in the new style (2026-12-11).**
  - **Header:** a saffron band with the day's main figure (paid plates to cook, next pickup).
  - **Stat cards:** the same five as the Orders overview, now one shared component.
  - **"On the menu today":** a row of round plates. Each shows paid and held portions and portions left, straight from the service day's portion budgets, and links to that dish's orders.
  - **Order cards and "Next to cook":** round plates too.
  - The page no longer says "Today" on a date that is not today.
- **Motion from the NACOS homepage (2026-12-11).** The owner sent the saved NACOS homepage. Its motion comes from WOW.js and animate.css on a standard Bootstrap template. Cadenro now has its own CSS versions of those effects; no NACOS code, files or media are used:
  - the tagline slides down and the headline zooms in on load;
  - sections fade up as they scroll into view;
  - dish tiles and the film zoom in, staggered;
  - steps and the live-figure blocks slide up at 0.1, 0.3 and 0.6 s;
  - figures count up when they come into view;
  - footer links slide right on hover;
  - the sticky header gains a shadow after scrolling, and a back-to-top button appears further down.

  Not taken, both deliberately:
  - **The page-load spinner:** it only delays the page.
  - **The photo carousel:** it needs real photos.

  The live-figure band shows only real counts (kitchens open, dishes published, plates left for the next pickup) with the sample label in demo mode. Reduced motion shows everything at rest. An earlier zip recreation of the NACOS motion was set aside at the owner's request.
- **Homepage trimmed, owner's food photos used (2026-12-11).** At the owner's request:
  - **"Powered by" strip removed** from the landing page. The component keeps its technology option, unused.
  - **Three kitchens on the homepage.** The rest sit behind "See all N kitchens" on `/marketplace`.
  - **Food photos the owner supplied:** jollof rice and chicken with plantain, and moi moi in leaves.
    - The jollof photo fills the closing call-to-action band, behind a dark gradient that keeps the text readable.
    - The moi moi photo sits in the landing and student-home heroes and in the kitchen-home header.
    - Dish tiles named "jollof" or "moi moi" show the matching photo; other dishes keep their illustrations.
    - The jollof photo arrived pasted into the chat, not as a file. It was recovered from the session transcript.
  - **Source not confirmed for either photo.** The owner has not said who took them. Their sizes (736 and 720 px wide) are typical of images saved from Pinterest, and the jollof's plantain looks possibly AI-generated. They are used for the jam demo because the owner chose them. Before any wider launch, either replace them with a kitchen's own photos or record who took them and that they may be shown (`docs/photo-requests.md`).
  - **Not used:** the second moi moi photo (FOODPLUSWORDS.COM watermark) and the parfait (looks AI-generated). The small chops tray waits for a kitchen that sells small chops.
  - **Real restaurants not added yet.** The owner listed eight Ile-Ife restaurants to add: Kingsfoodies, Orente Grills, Captain Cook, Country Kitchen, Foodhut, Quickbite, Cushy Cuisine, and Quick Pasta (spaghetti and chicken only). They stay off the site until:
    - the owner confirms each restaurant has agreed to be listed;
    - each restaurant's menu, prices, pickup point and hours are provided.

    Listing a real business with an invented menu would present a merchant partnership that does not exist (AGENTS.md §3).
- **Eight more sample kitchens under real restaurant names, and three more photos (2026-12-11).**
  - **The kitchens.** For the hackathon presentation, the owner chose eight Ile-Ife restaurants: Orente Grills, Quick Pasta, Kingsfoodies, Quickbite, Country Kitchen, Foodhut, Captain Cook and Cushy Cuisine. They are sample kitchens under those names.
  - **Not partners.** The owner confirmed that none of them has agreed to be on Cadenro yet. Onboarding would come later, in person, if the project continues.
  - **Menus are invented.** Every menu item and price is a sample in the style the owner described; Quick Pasta does spaghetti and chicken only.
  - **Labels on the site.** The cards carry the Sample label and the header shows the sample mode, as for every sample kitchen. At the owner's request the site carries no other wording about the listings; the presentation explains them.
  - **Earlier invented names dropped.** A first pass with invented names (Ember Grill House and others) was replaced the same day at the owner's request.
  - **Seed version 3.** The next deploy rebuilds the sample tenant. As before, this runs only in demo mode, keeps every account and sign-in, and clears sample orders.
  - **Home pages feature kitchens taking orders first, then fuller menus.** Riverside, the planner fixture kitchen, therefore stays in the kitchen preview. The marketplace keeps A to Z.
  - **Dish grids put dishes with a real photo first,** after dishes that can be ordered now.
  - **Riverside's "Fried rice & beef" is now "Fried rice & chicken"** (with prawns), so the owner's fried rice photo matches the dish it shows on. A photo of prawns on a beef dish would misstate what is in it.
  - **The photos:**
    - fried rice with chicken and prawns;
    - grilled fish with plantain in foil;
    - the small chops party tray, which looks AI-generated.

    The same source caveat as the jollof and moi moi applies.
  - **The "Live figures from the sample kitchens" note** under the live-figure band was removed at the owner's request. The "Sample kitchens" badge in the header and the Sample label on every kitchen and dish still mark the data as sample.
- **Footer, header and Novac (2026-12-11).** The owner sent the Travidox mobile footer as the layout to follow. Its structure was used, with Cadenro's own colours, logo and words:
  - **Email box.** Travidox has a newsletter. Cadenro has no mailing list, so a "Subscribe" button would be fake. The box opens account creation with the email already filled in (`/auth/sign-up?email=`). The address is only carried over if it looks like an email.
  - **No social icons.** Cadenro has no social accounts yet.
  - **Novac.** At the owner's request Novac is visible where payment is discussed: "Payments by Novac" with its logo in the footer, the second step on the landing page, a new "How do I pay?" FAQ, and the payment status on How it works. That status still said payments were simulated, which has been wrong since the switch to Novac test mode; it now follows the payment mode. Every mention says test mode while it is test mode. Novac is named as the checkout provider only, never as an investor, endorser or partner.
  - **Header.** "Menus" is dropped because "Order food" goes to the same page. "Help" is dropped because it is in the footer; it stays in the phone menu. The two mode badges become one "Sample · Test payments" chip, with the full wording in its tooltip.

### 2026-12-11 (reviews, labels, consistency, judge)

- **Reviews (owner's request: "add review demo").** A student can rate an order 1 to 5 with an optional comment, only after it was collected, only once (unique per order, enforced in PostgreSQL), and only their own. Kitchen pages show the average, the count and the latest reviews with the reviewer's first name only; the privacy page says so. The seed creates five reviews from five sample orders that go through the real flow (hold, payment through the simulator, preparing, ready, redemption with the pickup code), on the two invented kitchens only. The eight kitchens under real restaurant names get none: a fabricated review of a real business is off limits. There is no moderation yet (`KNOWN_LIMITATIONS.md`).
- **No "Sample" labels on the site (owner's request: "remove all the sample", "everywhere that sample appear", then "remove the novac test mode or you can add that in the very bottom").** The per-card chips, the header chip and the kitchen workspace chips are gone. Every public, student, sign-in and kitchen page now ends with one quiet line: "Menus, prices and reviews are illustrative. Payments run in Novac test mode; no real money is charged." Checkout keeps its own test-payment notice, because that is where a card is entered, and the admin console keeps its mode badges for operators. AGENTS.md asks for visible demo labels; the bottom line is the compromise that keeps the demo identified on every page while following the owner's instruction. A later polish brief asked to "clearly identify sample data, illustrative previews and test payments"; that line is how it is met. The repository docs keep describing the demo plainly.
- **"Built with" as one line in the footer.** The technology strip was removed at the owner's request; the polish brief asked for the technologies under "Built with", so they are named in plain text in the footer, not as logos. "Supported by" is unchanged: the owner confirmed each organisation in writing earlier today (above).
- **One scope for every kitchen figure.** "Paid plates to cook" counted plates already cooked and waiting at the counter; it now counts only paid portions not cooked yet. "Next pickups" listed the next paid orders from any day; it now follows the selected service date like every other figure. Empty states are worded from the same counts as the figures beside them, so a dashboard never says "no paid orders" next to paid orders: when everything is cooked it says so and points to the counter. The landing preview names the day it shows instead of always saying "today".
- **"Browse meals" is the one main student action** (header, hero and closing section said "Order food", "Browse today's menus" and "Browse menus"). Kitchen entry points stay as quieter links.
- **`npm run judge`.** One command runs the typecheck, the lint and every test, then prints each README claim with ✓ only if every test it names ran and passed; a claim with fewer matching tests than expected fails, so a renamed test cannot pass silently.
- **Hero copy and photos (owner's direction, after an outside review the owner endorsed).** The owner's four banners crossfade every 6 seconds behind still words, with a slow push-in; reduced motion shows the first photo only. The pause button was removed at the owner's request; hovering or focusing the dots holds a photo. The headline became "Order ahead. Cook smarter. Skip the queue." with "Connecting students and campus kitchens through intelligent ordering, production planning and seamless collection.", the underline went, "Ile-Ife" left the badge, and the shade over the photos fades out towards the food. The review asked for the "10 kitchens taking pre-orders" chip to be labelled as sample data; because the owner asked for no "Sample" labels, the chip was removed from the hero instead (the same figure stays in the band below, under the page's illustrative-data line).

### 2026-12-11 (deploy fix, supporter logos, student hero, reviews)

- **Deploy-time reset no longer waits on live traffic.** Clearing the sample tenant is one `TRUNCATE` across every sample table. It needs an exclusive lock on each table, so on a busy production database it queued behind open transactions and deadlocked, failing two builds. Each try now has a 10 s `lock_timeout` and up to seven retries with a growing pause. A failed try changes nothing. A retry logs how many other sessions there were, by state, and the age of the oldest open transaction.
- **Supporter logos from each organisation's own website (owner's request: "get all the logo of these people").** Each file was downloaded from the organisation's own site, and the source is noted next to its entry in `ecosystem-marquee.tsx`.
  - Chowdeck's and Kilimanjaro's header marks are white, made for dark headers. They are set in each brand's own colour from its site (Chowdeck green `#0C513F`, Kilimanjaro red `#ca2c33`) so they show on the light strip.
  - GDG OAU uses the GDG bracket mark with "GDG OAU" beneath. This replaces the earlier choice to show the name alone. The owner asked for logos, and each supporter's agreement is held by the team.
  - OAU Student Affairs uses the university crest with the division's name beneath.
  - Orda Africa's site was down (Cloudflare "DNS points to prohibited IP"), so it stays a name until a file is available.
- **Student home hero is one photo (owner's request).** The moi moi circle is gone. The rounded card is filled by the owner's jollof, moi moi and zobo banner, with the landing hero's dark-left shading so the white text reads.
- **Reviews stay real-flow only for real restaurant names.** The owner asked for reviews on every restaurant, at least 4.0. The two invented kitchens already average 4.7 (Riverside) and 4.5 (Sunrise). The eight kitchens under real Ile-Ife restaurant names get no seeded reviews, because invented reviews of real businesses on a public site would mislead the public. Their review sections fill from real collected orders only.

### 2026-12-12 (independent QA audit fixes, commit `70ce9ee`)

- **A `successful` Novac answer must name a payment channel.** The QA audit's `CDN-8RKS-3WK9-PAY1` turned paid with no card entered. Novac's verify responses showed why: in the test environment, a status check on an unpaid checkout marks it `successful` with an empty `channel`, no fee and no `transactionType`. Every checkout really paid reports `channel: card`, a fee and `sale`. Cadenro now records such an answer as pending (`successful_without_channel`), re-checks it, and never pays the order. Card digits were considered as the signal and rejected: they are empty on some checkouts that were really paid (`CDN-3SKW-JQKA`, `CDN-A6MW-PTAM`). The channel is documented by Novac for every payment method, so bank transfer and other methods still verify.
- **The background poll waits five minutes before its first check of a new checkout.** Because a check can itself settle an unpaid test checkout, polling while the student is still on Novac's page would end their payment. The return page and the webhook still verify at once; holds still expire on their own schedule.
- **The smoke run pays for real in test mode.** It pays with Novac's documented success test card through the documented card-payment endpoint, and refuses to unless the public key is a test key. It also leaves a second checkout unpaid, checks that it stays unpaid, and cancels it. Smoke references from before this change were never paid, so they were removed as T34 evidence in `IMPLEMENTATION_STATUS.md`, `novac-contract.md`, `NOVAC_INTEGRATION.md` and `README.md`; the old test-report entries are kept as the record of what was run, with a correction note.
- **Hydration error #418 came from the footer.** A paragraph held the test-mode footnote, itself a paragraph, so the browser split it and React's tree no longer matched. The footer now uses a `div` with sibling paragraphs. No layout change.
- **Cancelled and expired checkouts say "Order total", not "Total to pay".** Only an order that can still be paid, or whose payment is being confirmed, says "Total to pay".
- **The homepage film takes its dish from the marketplace data.** It showed a hardcoded ₦2,500 while the menu said ₦1,800. It now shows the published jollof dish's own name, price and preparation time.
- **The nav highlight is measured against the list.** Each link sits in its own positioned list item, so `offsetLeft` was always 0 and the highlight stayed on the first item.
- **Sample data version 5.** The production sample orders were dated 11 December, so the landing preview showed no orders for the current day. Raising the version rebuilds the sample tenant on the next deploy.
- **No test timeouts were raised.** In one local judge run, one notification test failed while the machine was also running browser sweeps (the test stage took 92 minutes). Alone it passes in 13 s, and the full suite re-run passed 170/170 in 47 s.

### 2026-12-12 (submission readiness: events and catering, sample-data freshness, payment retries)

- **Events and catering, built on the order path instead of beside it (owner's request: "Build Events now"; scope from the owner's proposal: request → chat → quotation → Novac payment → production planning).** An enquiry (`event_requests`) carries a conversation (`event_messages`) and versioned quotations (`event_quotes`, `event_quote_items`, migration `0006_events.sql`). Accepting the live quotation creates an ordinary order with `kind = 'EVENT'`, so payment, verification, the ledger, the planner, the kitchen board, notifications and the single-use pickup code are the existing, tested code. Rules from the proposal, each enforced on the server:
  - a quotation is not a booking: the booking counts only after Cadenro verifies the payment with Novac;
  - a revision supersedes the older version (one live quotation per enquiry, a unique index), and only the latest can be accepted;
  - capacity is reserved for 30 minutes at acceptance and released if unpaid; a payment that lands after that is allocated only if the event still fits, otherwise it opens a paid-unallocated case;
  - full payment only.
- **Event capacity is checked by the planner, not by portion counters.** A 30-portion event would blow through per-window pickup units and daily portion budgets that were sized for single plates, yet the kitchen may well be able to cook it. So event orders do not move those counters. Under the kitchen's service-day lock, the deterministic planner is run with the kitchen's paid orders and live holds, with and without the event. The event fits only if none of its portions are at risk and no other order's at-risk portions grow. The kitchen sees this check before sending, with the batches it would add or the exact reason it cannot be ready, and it is repeated at acceptance and for a late payment.
- **Polling, not websockets, for the conversation.** The enquiry page refreshes every 5 seconds while visible. Simple, works on the free plan, and nothing about payment depends on it.
- **No sample event bookings and no revenue simulator on the site.** The proposal's dashboard mock used real student-body names (NACOS and others) as example bookings; seeding them would read as real business. The Events pages start empty and fill from real use; the demo script creates one in about a minute.
- **Sample data stays fresh without deleting orders (owner's request: "safe, automatic demo-data freshness without deleting existing orders").** `SEED_VERSION` was deliberately not raised, because a version change rebuilds the sample tenant and clears its orders. Instead `refreshSampleData` (`src/modules/demo/refresh.ts`) only adds what is missing: pickup days for the fixture date and the next two days, copied from each sample kitchen's latest day, and the 24-portion planner fixture through the real hold, payment and verification path. It never deletes, edits or re-dates anything. It runs from the daily cron, each deploy (`prepare-deploy`), traffic (at most every 10 minutes per instance) and `npm run demo:refresh`. A lease row in `app_meta` stops overlapping runs; it refuses outside demo mode or on a tenant at another seed version.
- **Checkout pressed in two tabs at once waits instead of failing.** Found by an HTTP race run against Novac's sandbox: while the first request was still creating the checkout, a second one treated the new attempt as a lost response, asked Novac (not found yet), then hit Novac's duplicate-reference rule. One attempt ended `UNKNOWN` and no tab got a checkout address. Money was never at risk (unknown attempts are polled), but the customer got an error. A concurrent request now waits, up to 12 seconds (longer than the 8-second provider timeout), for an attempt that is less than 12 seconds old and has no provider answer yet, then reuses its address. A genuinely lost response (marked uncertain, or older) still takes the resume path of T13. New test T13b fails without the change and passes with it.
- **Idempotency keys no longer need `crypto.randomUUID`.** Browsers define it only on secure origins, so on the LAN address (`http://192.168.x.x`) the event page crashed and reserving or paying would have failed. Keys now come from `crypto.getRandomValues`, available everywhere; same length and alphabet. Production (https) was not affected.
- **`Server-Timing` on API responses.** Each API answer carries its handler time, and `cold` on an instance's first request, so a slow answer can be split into network, cold start and server work. It carries no data. Added to investigate the intermittent slow pickup confirmation.
- **Local databases are created as UTF-8.** On Windows, `initdb` picked WIN1252 and the naira sign in event messages failed to store. New clusters (local and test) are initialised with `--encoding=UTF8 --locale=C`. The existing local database was renamed to `cadenro_win1252_backup` (kept) and a UTF-8 one created, migrated and seeded. Production (Neon) is UTF-8 already.

### 2026-12-15 (project overview, manifest and discoverability)

- **One manifest for everything the project says about itself.** `PROJECT_MANIFEST.json` holds the problem, the approach, the claims and their tests, the judging criteria, the limits and the references. `src/lib/project` validates it with Zod and renders `PROJECT.md`, the README claims table, `llms.txt`, and `docs/HACKATHON_REQUIREMENTS.md`, `TECHNICAL_EVIDENCE.md`, `CAMPUS_IMPACT.md` and `INNOVATION.md` from it (`npm run docs:generate`). The /project page and the public routes read the same file. A test fails when a named file or test is missing, a generated document drifts or a Markdown link breaks, so the description cannot quietly fall behind the code. Hand-written documents (`ARCHITECTURE.md`, `NOVAC_INTEGRATION.md`, `KNOWN_LIMITATIONS.md`, `DEMO_GUIDE.md`) stay hand-written: their prose needs judgement a generator cannot supply.
- **The judge reads its claims from the manifest.** The 16 claims moved from `scripts/judge.ts` into the manifest unchanged, plus one new claim for the documentation layer, so the README and the judge cannot disagree.
- **Two documents renamed** to match the other entry points: `docs/demo.md` is `docs/DEMO_GUIDE.md` and `docs/known-limitations.md` is `docs/KNOWN_LIMITATIONS.md`. The original mandate (`AGENTS.md`, the TRD) still lists the old names; every link in the repository was updated.
- **/project is server-rendered with native `<details>`.** Progressive disclosure without client JavaScript, so the page works without scripts and adds nothing to the homepage bundle. Its planner figure runs the real planner on the manifest's hypothetical scenario at render time, labelled as hypothetical; a test checks the figure still matches the manifest's wording.
- **Structured data describes, it does not rate.** The Schema.org graph names the website, the team, the application, the overview and the source code. It has no ratings, reviews, prices or user counts, because there are none to report. The sitemap lists the public pages only; robots.txt keeps the apps behind sign-in, the API and the payment simulator out.
- **Team members are not named in the repository.** The documents name the team; the members are named on the submission form.
- **The judging text says "live Novac payments".** Cadenro runs in Novac's test environment and live mode stays locked until Novac approves the merchant account. The hackathon document marks this as needing confirmation with the organisers instead of claiming either way.

### 2026-12-15 (presentation pass before submission)

- **The homepage kitchen preview falls back to a labelled example.** The preview shows the sample kitchen's real overview and cooking plan only when that plan has batches to cook and nothing at risk. In the evening, the sample kitchen's paid plates are past their pickup times, so the plan is empty and every plate is at risk; the preview then showed "Nothing can start now", which said little about the product. It now shows an example service (28 made-up plates, two stoves) run through the same `plan()` function, badged "Illustrative example" with a note that the orders are made up. Its pickup times sit just ahead of the visitor's clock between 07:00 and 19:00 WAT, at 11:00 that day before 07:00, and at 11:00 the next day from 19:00. No order, payment or dashboard changes: `src/lib/kitchen-example.ts` builds the example in memory, and `tests/unit/kitchen-example.test.ts` checks it at eleven times of day.
- **Google sign-in is hidden until it is configured.** Without an OAuth client the sign-in and sign-up pages showed a disabled Google button, an explanation and an "or with email" divider. They now show the email form alone. The Google flow and its tests are unchanged and the button returns as soon as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set.
- **One sign-up prompt at the end of the homepage.** The homepage ends with its own sign-up band, and the footer's sign-up box sat directly under it. A page that marks its band with `data-page-cta` now hides the footer box with a CSS `:has()` rule, without script. Other pages keep the footer box.
- **/project opens with people before mechanisms.** A short scene (a student between lectures, a kitchen deciding how much to cook) and a three-column "Cadenro in 30 seconds" for students, kitchens and event organisers now come before the technical explanation. Both live in the manifest (`identity.opening`, `solution.atAGlance`), so PROJECT.md and llms-full.txt carry the same text.
- **Novac is named where kitchens look, not only where students pay.** The student pages already named Novac; the kitchen pages said "paid" and "confirmed" without saying who confirmed it. The kitchens page, the kitchen overview's "Paid, to cook" figure, the transactions ledger and the homepage example now say the payment was verified with Novac. Like the homepage steps, the wording follows `PAYMENT_MODE`: with the built-in simulator the pages keep the neutral wording, because nothing is verified with Novac there.

### 2026-12-15 and 16 (Google sign-in on, webhook delivering, feedback form, team named)

- **Continue with Google is on in production**, with the one-click sample accounts kept. The account owner created the Google OAuth client ("Cadenro web", redirect URI `https://cadenro.vercel.app/api/v1/auth/google/callback`) on 15 December. The two values were added to Vercel for Production only, the secret marked sensitive, and the client file was deleted from the machine afterwards. Sign-up for a student or judge is then one click, and the sample accounts still need no personal details.
- **The Novac test webhook is set, and nothing else in the dashboard.** The test webhook URL is `https://cadenro.vercel.app/api/v1/webhooks/novac`. The live webhook and both callback fields stay empty, because Cadenro sends its return address with each checkout and has no live keys. Deliveries are still only hints that start Cadenro's own verify call.
- **A public feedback form instead of quoted testimonials.** Cadenro shows no testimonials. Instead, `/feedback` asks who answered, what they tried, 1 to 5 stars (overall required; ease of use and trust optional), whether they would use it, a few student or kitchen questions and two free-text boxes. Name and contact are optional, and quoting needs a ticked box. Staff mark the team's own answers as Team member and junk as Excluded; only Counted answers reach the totals, and nothing is deleted. The network address is stored only as a keyed one-way hash for the rate limit.
- **Sample staff accounts see a safe view of feedback.** The sample admin's password is on the sign-in page, so a staff account on the sample domain sees only the totals and answers people agreed to have quoted, without contact details. It cannot export the CSV or change a status.
- **Answers from a shared sample account do not count as verified customers.** The first real answers all showed "Placed a verified test order", because the sample student account has seeded paid orders and anyone can sign in to it. The badge, the total and the CSV now credit a verified order only to the respondent's own account. Answers from a sample account are labelled "Shared sample account".
- **Team admin access without a database console.** Vercel will not hand out the production database address, because it is marked sensitive. So a deploy step reads `GRANT_ADMIN_EMAILS` and grants ADMIN only to an active account that signed in with Google using that email. Google has checked that the person owns the address, so the setting cannot hand admin to a password account someone else registered. Sample addresses are refused. Grants are idempotent and audited, and the build log shows counts only, never emails. `npm run staff:grant` does the same locally.
- **Team members are named** (replacing the 15 December decision above). The team lead asked for the three builders to appear in the repository and on the site: Eniola Akingbade (team lead, a student at Obafemi Awolowo University), Jayeoba Victor and David Adedeji. They are listed in the manifest's `team.members` and rendered in the README, PROJECT.md and /project. The registration itself still lives on the Builders Jam portal.
- **The support address is the team lead's own inbox**, by the team lead's choice, replacing the placeholder `support@cadenro.invalid` on /help and /privacy. It is one person's mailbox with no ticketing; a pilot would need a shared channel.

### 2026-12-16 (judge path, CI, published feedback, demo video)

- **The judge runs on GitHub Actions.** `.github/workflows/judge.yml` runs `npm ci` and `npm run judge` on every push to `main`, on pull requests and on demand, with read-only repository access. The integration tests start their own PostgreSQL there too, so the run needs no secret.
- **The first CI run found a real race.** One of five rounds of the "concurrent first sign-ins for one Google account" test failed on the runner: the second request saw the email already taken and answered "exists" instead of signing the same person in. The account check now reads the user and whether that user already has this Google identity in one statement, inside the same transaction. The test runs five rounds, and the judge now prints the first line of a failing test's error.
- **Sample staff accounts open every sample kitchen.** A reviewer placed an order at one sample kitchen and signed in as the owner of another, so the order never appeared. The public owner, kitchen and pickup accounts now hold memberships at all sample kitchens (never a real one), added by the seed and by the daily top-up without a rebuild. Sign-in opens the kitchen with the most recent verified payment, and the kitchen menu at the top switches.
- **The homepage kitchen section links to the planner you can try**, `/for-vendors#planner`, instead of the kitchens page's top. The homepage design is unchanged.
- **Chosen feedback appears on /project.** Staff can show an answer on /project only if it is Counted, the person ticked consent to be quoted and wrote a comment; a database constraint enforces the same rule, and marking an answer Team member or Excluded takes it off. /project shows the first word of the name only, never contact details, and says the quotes are a team selection. The totals beside them count all Counted answers, not just the quoted ones.
- **"Payouts" left the sample owner's description** on the sign-in page, because Cadenro does not pay kitchens out. It reads "Plan, menu, payments".
- **Test payments are explained where people pay.** Live payments were not available to the team in time, so Cadenro stays on Novac's test environment. The checkout, the help page and the footer line now say so, and that live payments will be switched on as soon as they are available. Nothing about how payment works changed.
- **/project ends with a short "Pilot readiness" block instead of the full limitations table.** The table read as an internal audit on a page meant for visitors. The block states that payments run in Novac's sandbox with no real money moved, that there is early feedback but no pilot or structured interviews, and that the next milestone is live merchant onboarding and a campus pilot. It links to `docs/KNOWN_LIMITATIONS.md`, and keeps "How we will measure impact". Every limitation is still in that file, in `PROJECT.md` and in the README.
- **Chosen feedback also appears on the homepage, with each person's stars.** The same answers as /project (Counted, consent to be quoted, a comment, chosen by staff), at most four, between Events and the questions. The section is left out when none is chosen or the database cannot be reached. It is server-rendered, so the homepage gains no script.
- **Staff can correct the name shown with an answer.** One respondent gave a nickname; after the team checked with her, staff can change the name (never the answer) from /admin/feedback. Each change is audited with the old and new name.
- **One food seller conversation is recorded** in `pilot-evidence.md`: the team visited a food seller, Peter, who then answered the form and agreed to be quoted. It is one conversation, not a partnership.
- **A demo video is in the repository**, `docs/media/cadenro-demo.mp4` (2 minutes 30 seconds, 1920 by 1080, about 25 MB). It records the live site with sample accounts and Novac test cards. Two captions in it were true when recorded and are now behind: it shows 231 tests (237 now) and says webhook delivery had not been observed (it has, since 15 December).
