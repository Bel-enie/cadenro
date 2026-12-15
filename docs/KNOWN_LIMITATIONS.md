# Known limitations

Last updated 15 December 2026. What this build does not do or has not proven. The short version, with what we do about each, is in [PROJECT.md](../PROJECT.md#limitations).

## Integration and evidence

- **Novac runs in test mode only.** Production uses Novac's test environment with test cards; no real money has moved and live mode is locked (`NOVAC_INTEGRATION.md`). The sandbox's own limits are listed under "Novac sandbox limitations" below.
- **Hosted demo, not a pilot.** `https://cadenro.vercel.app` runs the seeded demo kitchens (Neon Postgres, Novac test mode) on Vercel's free plan. It is not a pilot: it holds no real vendor, student or payment, cold starts apply (measured on 12 December: about 2.8 s for the first request after an idle period, about 1 s for the next ones from Nigeria, of which the server work is around 10 ms), and the Hobby plan limits the cron to once a day.
- **No pilot, no outcome metrics** (`pilot-evidence.md`).
- **Visual QA was done with headless Chrome, not on real devices.** Screenshots were taken at 1440, 1024, 768 and 390 px (phone width through a local iframe harness, because Chrome's headless window will not shrink below ~500 px on Windows) for the landing page, how-it-works, for-kitchens, menus, a storefront, sign-in, the student home and orders pages, the vendor overview, kitchen board and planner, and the admin health page. Defects found were fixed. On 15 December the /project page was also checked at 390 and 360 px with device emulation. Not yet inspected: the other pages at 360 px, keyboard focus order, reduced-motion behaviour and real phones.
- **The ten kitchens on the hosted site are a demo for the presentation.** Riverside Rice Corner and Sunrise Amala Spot are invented. The other eight use the names of Ile-Ife restaurants the team chose, with invented menus and prices; none has agreed to anything or joined Cadenro. At the owner's request the site shows no per-card label; one line at the bottom of every page says the menus, prices and reviews are illustrative and that payments run in Novac test mode.

## Novac sandbox limitations

What Novac's test environment does, or does not let us prove, as observed between 11 and 12 December 2026 (details and references in `NOVAC_INTEGRATION.md`):

- **A status check settles an unpaid test checkout.** Novac's verify endpoint then answers `successful` with an empty payment `channel` and no fee, and the hosted page refuses a card afterwards ("Transaction Completed"). Cadenro treats a `successful` answer without a channel as unpaid, and its background poll waits five minutes before first checking a new checkout so it cannot end a payment the student is still making.
- **Declines cannot be produced.** Novac's documented failure test card is charged successfully (`channel: card`). Cadenro's handling of `failed`, `abandoned` and reversed payments is proven only against Novac's documented responses with a stubbed HTTP layer (`tests/integration/novac.test.ts`).
- **The test verify endpoint does not check the key**, and its response names no merchant account. Cadenro sends a per-attempt nonce at initiation and credits a payment only when the same nonce comes back.
- **Webhooks are unsigned.** The only documented authenticity signal is Novac's source address (`18.233.137.110`). Cadenro treats a webhook as a hint that triggers its own verification, so webhook delivery is a speed-up, not a dependency. On 12 December no webhook reached the production URL after three test payments, so the URL is not yet active in the Novac dashboard; webhook verification is therefore unproven (`NOVAC_INTEGRATION.md`, "Webhooks").
- **Card digits are unreliable** (filled on some paid checkouts, empty on others), so nothing depends on them.
- **Only whole-naira amounts work**; a fractional amount fails, so sample prices are whole naira.
- **A reused reference is rejected** with "Transaction record exist" (the documentation says "Duplicate transaction reference."). Two checkouts started for one order at the same instant used to hit this; the second now waits for the first (T13b).
- **Refunds are not executed through the API.** The documentation warns that the refund response does not confirm the customer was refunded for hosted-card payments, so refunds are recorded by support with evidence.
- **Split payments and payouts are not enabled**; settlement goes to the one test merchant account.
- **Latency.** On the development machine, a checkout request through Cadenro's local server took about 1.7 to 2.3 s and a verify request about 2.7 to 3.3 s (six sent at once), each including Cadenro's own work and Novac's answer. A paid order therefore turns paid a few seconds after the student returns from Novac.
- **The test keys shared in chat during setup have been regenerated** by the account owner and replaced; Cadenro reads them only from environment variables.

## Product scope (P0 only)

- **Notifications are in-app only** (durable, with unread counts). No email, SMS, WhatsApp or push.
- **Events and catering are one kitchen, one collection, full payment.** An event is collected in one pickup window with one code; there are no deposits, instalments, delivery or multi-kitchen events. The conversation refreshes every 5 seconds while the page is open (no live push), and attachments are not supported. A kitchen quotes only for days it has open with pickup windows; customers can enquire up to 90 days ahead (checked on the server). The quotation form offers windows up to 60 days ahead, but sending a quotation re-checks only that the window is open, not the 60-day range.
- **Forecasting and the AI copilot are not built** (P1). The `ENABLE_AI`, `ENABLE_FORECAST` and `GEMINI_API_KEY` settings exist but nothing reads them. The planner is a deterministic greedy heuristic that uses paid demand only; it is not machine learning and not a proven optimum.
- **Planner inputs and checks.** Ready stock is supported by the planner but production always passes none. Approving a plan records its input hash, but the logic that marks an approval stale when the inputs change has no automated test (T26 is partial).
- **No menu image uploads.** Some dishes show a photo from `public/images/food/`, matched by dish name; the rest use original illustrations. There is no upload flow, and the photos' sources are not yet confirmed (`photo-requests.md`).
- **Reviews have no moderation or reporting yet.** Only students who collected an order can review it, once, and only their first name is shown; there is no way to hide or report a review. The live reviews come from seeded orders on the two invented kitchens.
- **Refunds are recorded, not executed.** An admin records a refund that was performed with the provider, with its reference and an evidence reference. There is no refund API call.
- **No automated payouts or wallet.** The ledger is for reconciliation against the provider statement.
- **Inventory beyond portion budgets** (ingredients, stock) is not modelled.
- **Prepared/leftover end-of-day counts** are not captured (needed for the pilot measurement plan).

## Operational

- **Background jobs** (hold expiry sweep, payment polling, outbox dispatch, no-show flagging) have no resident worker. They run every 15 s under `next dev`, from hot read paths at most every 20 s per instance (`maybeRunJobs`), and from the Vercel cron once a day with `CRON_SECRET`; any other host must call `POST /api/v1/jobs/run` with the job secret from a scheduler. Correctness does not depend on any of these (expiry and redemption are decided inside transactions against the database clock), but displayed counters and vendor notifications can lag on an idle instance.
- **Rate limits are per IP and per account** in a database table; behind shared campus NAT the per-IP login limit (30 per 10 min) may be felt by many users at once.
- **A sample rebuild keeps accounts and sessions** but replaces all tenant data (orders, menus, ledger) on the hosted database. It runs only when `SEED_VERSION` or the payment mode changes. Day-to-day freshness comes from the non-destructive top-up instead (`npm run demo:refresh`, also run by the daily job, deploys and traffic), which only adds pickup days and the planner fixture.
- **Demo account passwords are displayed on the sign-in page in demo mode.** The seed refuses to run in pilot mode, so these accounts cannot exist there.
- **Camera scanning needs `BarcodeDetector`** (Chrome/Edge/Android browsers). Elsewhere staff use the manual code, which is always available.
- **Ledger CSV** is capped at 500 entries per export and the audit page shows the latest 200 rows.
- **Time zone is fixed to Africa/Lagos (+01:00)**; the campus has no DST, but a future multi-campus deployment would need per-vendor zones.
- **Support contact** `support@cadenro.invalid` is a placeholder and not monitored.

## Hackathon and documentation

- **"Live Novac payments."** The organisers' judging line says judges test "live Novac payments". Cadenro's payments are real calls to Novac's API in Novac's test environment, with test cards; live mode is built but locked behind pilot data, live keys and an explicit opt-in. Whether test mode meets the rule needs confirming with the organisers ([HACKATHON_REQUIREMENTS.md](HACKATHON_REQUIREMENTS.md#eligibility)).
- **Team eligibility cannot be shown from the code.** The rules require exactly three builders and an OAU student as team lead; the team confirms this on the submission form. The documents name the team, not its members.
- **The documents are built from one manifest.** `PROJECT.md`, the focused documents in `docs/`, the README claims table and `llms.txt` come from `PROJECT_MANIFEST.json`. `npm run docs:check` proves they match it and that every file and test it names exists; it reads test titles from the source, while `npm run judge` checks the same claims against a real test run. Prose in the hand-written documents (`ARCHITECTURE.md`, this file, `NOVAC_INTEGRATION.md`) is checked only for broken links.

## Security notes

- Webhook ingress exists but is untrusted by design: without a documented Novac signature it can only trigger an independent server-side check.
- Sessions are opaque tokens in an HTTP-only cookie; there is no password reset or email verification flow yet.
- **Google sign-in needs an OAuth client.** The sign-in and sign-up pages show email only until the owner creates a Web OAuth client in Google Cloud Console and sets `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`. Each host needs its redirect URI registered (`<APP_URL>/api/v1/auth/google/callback`); Vercel preview URLs change per deployment, so Google sign-in is expected to work on the production domain and localhost only. The full Google round trip has not been exercised against Google yet (no client configured); the flow is covered by unit tests with a stubbed token endpoint and by real-database account tests.
- **Google and password accounts are not linked.** An email that already has a password account cannot sign in with Google (deliberate, see `DECISIONS.md`), and a Google-created account cannot add a password yet.
- Service-role style credentials are never used in the browser; all mutations are server actions or same-origin API routes with role checks in the modules.
