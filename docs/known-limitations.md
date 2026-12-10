# Known limitations

Last updated 11 December 2026. Honest list of what this build does not do or has not proven.

## Integration and evidence

- **Novac runs in test mode only.** Production uses Novac's test environment with test cards; no real money has moved and live mode is locked (`NOVAC_INTEGRATION.md`). Novac's webhooks are unsigned, so they only trigger Cadenro's own verification. The test verify endpoint does not check the key, so Cadenro requires its own nonce back before crediting. The webhook URL must still be entered in the Novac dashboard by the account owner (until then, return-page checks and the poller verify payments). The test keys were shared in chat during setup and should be regenerated.
- **Hosted sample deployment, not a pilot.** `https://cadenro.vercel.app` runs the demo tenant (Neon Postgres, mock payments) on Vercel's free plan. It is not a pilot: it holds no real vendor, student or payment, cold starts apply, and the Hobby plan limits the cron to once a day.
- **No pilot, no outcome metrics** (`pilot-evidence.md`).
- **Visual QA was done with headless Chrome, not on real devices.** Screenshots were taken at 1440, 1024, 768 and 390 px (phone width through a local iframe harness, because Chrome's headless window will not shrink below ~500 px on Windows) for the landing page, how-it-works, for-kitchens, menus, a storefront, sign-in, the student home and orders pages, the vendor overview, kitchen board and planner, and the admin health page. Defects found were fixed. Not yet inspected: 360 px, keyboard focus order, reduced-motion behaviour and real phones.
- **The two kitchens on the hosted site are fictional sample listings** (Riverside Rice Corner, Sunrise Amala Spot), shown until a campus vendor publishes. The "Built for the campus ecosystem" strip names partner categories only; no university, developer community, payment provider or vendor has authorised its logo and none is shown.

## Product scope (P0 only)

- **Notifications are in-app only** (durable, with unread counts). No email, SMS, WhatsApp or push.
- **Forecasting and the AI copilot are not enabled** (P1). The planner is deterministic and uses paid demand only.
- **No menu images or uploads**; `image_path` exists in the schema but there is no upload flow. Dishes use original SVG illustrations; the owner intends to supply generated images, none are wired yet.
- **Refunds are recorded, not executed.** An admin records a refund that was performed with the provider, with its reference and an evidence reference. There is no refund API call.
- **No automated payouts or wallet.** The ledger is for reconciliation against the provider statement.
- **Inventory beyond portion budgets** (ingredients, stock) is not modelled.
- **Prepared/leftover end-of-day counts** are not captured (needed for the pilot measurement plan).

## Operational

- **Background jobs** (hold expiry sweep, payment polling, outbox dispatch, no-show flagging) have no resident worker. They run every 15 s under `next dev`, from hot read paths at most every 20 s per instance (`maybeRunJobs`), and from the Vercel cron once a day with `CRON_SECRET`; any other host must call `POST /api/v1/jobs/run` with the job secret from a scheduler. Correctness does not depend on any of these (expiry and redemption are decided inside transactions against the database clock), but displayed counters and vendor notifications can lag on an idle instance.
- **Rate limits are per IP and per account** in a database table; behind shared campus NAT the per-IP login limit (30 per 10 min) may be felt by many users at once.
- **A sample rebuild keeps accounts and sessions** but replaces all tenant data (orders, menus, ledger) on the hosted database.
- **Demo account passwords are displayed on the sign-in page in demo mode.** The seed refuses to run in pilot mode, so these accounts cannot exist there.
- **Camera scanning needs `BarcodeDetector`** (Chrome/Edge/Android browsers). Elsewhere staff use the manual code, which is always available.
- **Ledger CSV** is capped at 500 entries per export and the audit page shows the latest 200 rows.
- **Time zone is fixed to Africa/Lagos (+01:00)**; the campus has no DST, but a future multi-campus deployment would need per-vendor zones.
- **Support contact** `support@cadenro.invalid` is a placeholder and not monitored.

## Security notes

- Webhook ingress exists but is untrusted by design: without a documented Novac signature it can only trigger an independent server-side check.
- Sessions are opaque tokens in an HTTP-only cookie; there is no password reset or email verification flow yet.
- **Google sign-in needs an OAuth client.** It stays disabled (with a visible reason) until the owner creates a Web OAuth client in Google Cloud Console and sets `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`. Each host needs its redirect URI registered (`<APP_URL>/api/v1/auth/google/callback`); Vercel preview URLs change per deployment, so Google sign-in is expected to work on the production domain and localhost only. The full Google round trip has not been exercised against Google yet (no client configured); the flow is covered by unit tests with a stubbed token endpoint and by real-database account tests.
- **Google and password accounts are not linked.** An email that already has a password account cannot sign in with Google (deliberate, see `DECISIONS.md`), and a Google-created account cannot add a password yet.
- Service-role style credentials are never used in the browser; all mutations are server actions or same-origin API routes with role checks in the modules.
