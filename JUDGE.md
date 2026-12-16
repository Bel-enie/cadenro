# Judge Cadenro in 3 minutes

Live app: **https://cadenro.vercel.app**. Payments run in **Novac test mode**: use Novac's documented test card, and no real money moves. The test accounts are listed on the sign-in page under "Try a test account", and in [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md).

## 1. Order as a student (about a minute)

1. Open the live app and press **Browse meals**. Pick **Riverside Rice Corner** and add a dish.
2. Open the cart and choose a pickup time. Only times with room are offered; the plate and the place are held for 10 minutes while you pay.
3. Sign in as the student when asked, and go to checkout. You land on **Novac's hosted payment page**.
4. Pay with Novac's test card. Back on Cadenro, the order page says the payment is being confirmed until Cadenro has asked Novac itself. Only then does it turn paid. Close the tab instead of paying, and the order never turns paid.

## 2. Cook it as the kitchen (about a minute)

1. In a second browser or a private window, sign in as the kitchen owner (`owner@demo.cadenro.test`). You land in the kitchen workspace of the kitchen that was paid most recently, which is yours if you just paid. The owner, kitchen and pickup accounts can open every sample kitchen; the kitchen menu at the top switches between them.
2. The new order is in the paid figures, in **Next pickups** and in the cooking plan. The plan states its batches and, when the kitchen cannot finish in time, exactly how many paid plates are at risk.
3. Open the order or the kitchen board: **Start preparing**, then **Mark ready**.

## 3. Collect it once (about a minute)

1. The student's order now shows **Ready** with a pickup code (a QR code and a typed code).
2. In the kitchen workspace, open the **Pickup desk** and enter the code, then **Confirm handover**: the order is collected, on both accounts.
3. Enter the same code again: it is refused as already collected.
4. The student can now rate the order. Reviews appear on the kitchen's page with the reviewer's first name only.

## Run the proof

```bash
npm install
npm run judge
```

It needs no credential and no network: the integration tests start their own PostgreSQL. GitHub Actions runs the same command on every push to `main` ([workflow](.github/workflows/judge.yml)). It runs the typecheck, the lint and every test once, then prints each claim from the README (kept in `PROJECT_MANIFEST.json`) with ✓ only if every test it names ran and passed. A claim with fewer matching tests than expected fails, so a renamed or deleted test cannot pass silently.

A real run on 16 December 2026, on this repository with the code at commit `4804cce`. Every gate passed. The 3 tests added since the previous recorded run cover the sample staff accounts opening every sample kitchen, showing on /project only the feedback answers the team chose, and correcting the name shown with an answer. GitHub Actions ran the same judge on `4804cce` with the same result (run 49694498679). The previous runs also passed every gate: 235 of 235 tests on 16 December at commit `f3e5bc5`, 215 of 215 on 15 December at `7b00f3f`, 201 of 201 earlier that day at `5bb4e55`, and 184 of 184 (19 gates) on 12 December at `e3fd269`.

```
Cadenro judge: every gate runs here, now. ✓ means it passed on this run.

✓ Typecheck: tsc --noEmit  (21s)
✓ Lint: eslint  (77s)
✓ All tests: 238 of 238 passed, on a real PostgreSQL for the integration suite  (276s)

Claims, each held to the tests that prove it:

✓ Nothing is oversold: two students racing for the last portion or pickup place, exactly one gets it  (5 tests in reservations.test.ts, schema.test.ts)
✓ The server sets every price; a changed menu is re-quoted, never charged silently  (4 tests in reservations.test.ts, catalog.test.ts, cart-reconcile.test.ts)
✓ An order turns paid only after Cadenro asks the payment provider itself  (6 tests in payments.test.ts, novac.test.ts, milestones.test.ts)
✓ Wrong money is never posted silently: wrong amount, wrong merchant, foreign or reversed payments open a case  (8 tests in payments.test.ts, novac.test.ts)
✓ A lost provider response or a checkout pressed in several tabs at once never leads to a second charge  (3 tests in payments.test.ts, novac.test.ts)
✓ A paid order is never dropped: late payments, expiry races, stale failures and outages keep it paid  (5 tests in payments.test.ts)
✓ The kitchen can only cook paid orders, and only in order: preparing, then ready  (2 tests in fulfilment.test.ts, schema.test.ts)
✓ A pickup code works once, only at the right kitchen, and cannot be guessed or replayed  (4 tests in fulfilment.test.ts)
✓ One kitchen's staff cannot read or change another kitchen's menu, windows or orders  (4 tests in catalog.test.ts, fulfilment.test.ts)
✓ The cooking plan is deterministic and states the exact shortfall instead of hiding it  (12 tests in planner.test.ts)
✓ An event booking counts only after its payment is verified, and only the latest quotation can be accepted  (10 tests in events.test.ts)
✓ Sample data refreshes for the coming days without deleting or changing any order  (4 tests in demo-refresh.test.ts)
✓ Only a student who collected an order can review it, once  (2 tests in reviews.test.ts)
✓ A wrong configuration refuses to start: no simulated payments with real data, no live money without opt-in  (11 tests in config.test.ts)
✓ Kitchen notifications are delivered once, even when a handler crashes and retries  (2 tests in fulfilment.test.ts, vendor-notifications.test.ts)
✓ The audit log is append-only  (1 test in schema.test.ts)
✓ The public description matches the code: every file and test it cites exists, the documents and public routes built from it are current, and its structured data claims no ratings, prices or user numbers  (17 tests in project-docs.test.ts, project-routes.test.ts, discoverability.test.ts)

All 20 gates passed.
```

## Where to look in the code

| Question | Where |
|---|---|
| How is a place held without overselling? | `createHold` in `src/modules/reservations`, and the check constraints in `db/migrations/0001_core.sql` |
| When does an order turn paid? | `verifyAttempt` in `src/modules/payments/verify.ts`; the Novac calls are in `src/modules/payments/novac-provider.ts` |
| What does a webhook do? | `src/app/api/v1/webhooks/novac`: it only triggers `verifyAttempt` |
| How does the plan decide batches? | `src/modules/planning` (pure and deterministic; tests in `tests/unit/planner.test.ts`) |
| How is a pickup code made and redeemed once? | `src/modules/fulfilment` |
| What does the hosted smoke journey do? | `scripts/e2e-smoke.ts`; its runs are listed in `docs/test-report.md` |

What is not proven, and what is not built, is listed in [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md).
