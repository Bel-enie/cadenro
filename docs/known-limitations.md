# Known limitations

Last updated 10 December 2026. Honest list of what this build does not do or has not proven.

## Integration and evidence

- **Novac is not integrated.** Payments run only through a clearly labelled mock provider in demo mode. `novac_sandbox` and `novac_live` are refused at boot. Acceptance test T34 is BLOCKED (`novac-contract.md`).
- **No deployment.** The app has been built and run locally only (`next build` + `next start`). No hosting credentials were available; no public URL exists.
- **No pilot, no outcome metrics** (`pilot-evidence.md`).
- **Visual QA was done with headless Chrome, not on real devices.** Screenshots were taken at 1440 px and at 390 px (through a local iframe harness, because Chrome's headless window will not shrink below ~500 px on Windows) for the landing page, menus, a storefront, sign-in, the student home and orders pages, the vendor overview, kitchen board and planner, and the admin health page. Defects found were fixed. Not yet inspected: 360/768/1024 px, keyboard focus order, reduced-motion behaviour and real phones.

## Product scope (P0 only)

- **Notifications are in-app only** (durable, with unread counts). No email, SMS, WhatsApp or push.
- **Forecasting and the AI copilot are not enabled** (P1). The planner is deterministic and uses paid demand only.
- **No menu images or uploads**; `image_path` exists in the schema but there is no upload flow.
- **Refunds are recorded, not executed.** An admin records a refund that was performed with the provider, with its reference and an evidence reference. There is no refund API call.
- **No automated payouts or wallet.** The ledger is for reconciliation against the provider statement.
- **Inventory beyond portion budgets** (ingredients, stock) is not modelled.
- **Prepared/leftover end-of-day counts** are not captured (needed for the pilot measurement plan).

## Operational

- **Background jobs** (hold expiry sweep, payment polling, outbox dispatch, no-show flagging) run every 15 s only under `next dev`; a deployment must call `POST /api/v1/jobs/run` with the job secret from a scheduler. Correctness does not depend on the ticker (expiry and redemption are decided inside transactions against the database clock), but displayed counters and vendor notifications can lag without it.
- **Rate limits are per IP and per account** in a database table; behind shared campus NAT the per-IP login limit (30 per 10 min) may be felt by many users at once.
- **Demo reset truncates sessions**, signing everyone out.
- **Demo account passwords are displayed on the sign-in page in demo mode.** The seed refuses to run in pilot mode, so these accounts cannot exist there.
- **Camera scanning needs `BarcodeDetector`** (Chrome/Edge/Android browsers). Elsewhere staff use the manual code, which is always available.
- **Ledger CSV** is capped at 500 entries per export and the audit page shows the latest 200 rows.
- **Time zone is fixed to Africa/Lagos (+01:00)**; the campus has no DST, but a future multi-campus deployment would need per-vendor zones.
- **Support contact** `support@cadenro.invalid` is a placeholder and not monitored.

## Security notes

- Webhook ingress exists but is untrusted by design: without a documented Novac signature it can only trigger an independent server-side check.
- Sessions are opaque tokens in an HTTP-only cookie; there is no password reset or email verification flow yet.
- Service-role style credentials are never used in the browser; all mutations are server actions or same-origin API routes with role checks in the modules.
