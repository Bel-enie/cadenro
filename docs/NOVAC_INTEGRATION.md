# Novac integration

**Status (11 December 2026):** Novac **test mode** is connected and running on the production deployment (`PAYMENT_MODE=novac_sandbox`). A real sandbox checkout was created, paid with Novac's documented test card, verified server-side by Cadenro and reflected in the kitchen's paid demand and planner. **Live mode is not enabled**: no real money has moved, and live mode needs pilot data, live keys and an explicit opt-in (see "Modes").

Source of truth: Novac's developer documentation at developer.novacpayment.com, read on 10–11 December 2026. Nothing below is guessed. Where the documentation is silent, that is stated, and Cadenro takes the cautious option.

## Architecture

```
student ──► /app/checkout/[orderId] ──► POST /api/v1/orders/:id/checkout
                                           │  startCheckout(): payment attempt row (idempotent), then
                                           ▼  NovacProvider.createCheckout() — network call OUTSIDE any DB transaction
                              POST {NOVAC_API_BASE_URL}/api/v1/initiate   (public key)
                                           │  ◄── data.paymentRedirectUrl  (https://checkout.novacpayment.com/pay/…)
student ──► Novac hosted checkout (test card) ──► returns to /app/orders/[id]?checkout=return
                                           │  the return is only a hint: the page asks the server to verify
                                           ▼
           verifyAttempt()  ──►  GET {NOVAC_API_BASE_URL}/api/v1/checkout/{ref}/verify   (secret key)
                                           │  status, amount, currency, domain, checkoutMetadata
                                           ▼
           one DB transaction: classify → ledger entry (PRIMARY / EXCESS / UNMATCHED) → convert hold to allocation
           (or open a support case) → audit + outbox (vendor "new paid order", student notification)

Novac webhook ──► POST /api/v1/webhooks/novac ──► recorded as an untrusted hint ──► the same verifyAttempt()
jobs (cron / admin "Run jobs") ──► pollPendingAttempts() with backoff ──► the same verifyAttempt()
```

| Piece | File |
|---|---|
| Adapter (initiate, verify, amount conversion, nonce, response schemas) | `src/modules/payments/novac-provider.ts` |
| Provider interface and mock (sample mode only) | `src/modules/payments/provider.ts`, `mock-provider.ts` |
| Checkout start, idempotency, uncertain-create handling | `src/modules/payments/checkout.ts` |
| Verification, classification, ledger, conversion, quarantine | `src/modules/payments/verify.ts` |
| Webhook ingestion (untrusted) | `src/modules/payments/webhook.ts`, `src/app/api/v1/webhooks/novac/route.ts` |
| Mode rules and key checks | `src/lib/config.ts` |
| Sandbox check script | `scripts/novac-sandbox-check.ts` (`npm run novac:check`) |

## Environment variables (names only)

| Name | Where | Notes |
|---|---|---|
| `PAYMENT_MODE` | Vercel Production + Preview, `.env` | `mock` (sample mode only), `novac_sandbox`, `novac_live` |
| `NOVAC_PUBLIC_KEY` | Vercel (sensitive), `.env` | `nc_testpk_…` in sandbox. Used only server-side for initiate. |
| `NOVAC_SECRET_KEY` | Vercel (sensitive), `.env` | Test secret key in sandbox. Server-side only; never logged, never sent to the browser. |
| `NOVAC_API_BASE_URL` | optional | Defaults to `https://api.novacpayment.com` (documented; test and live share it). |
| `NOVAC_WEBHOOK_ALLOWED_IPS` | optional | Defaults to Novac's documented webhook source `18.233.137.110`. |
| `ENABLE_LIVE_CHECKOUT` | leave `false` | Required `true` only for `novac_live`, which also requires `DATA_MODE=pilot` and live keys. |

The app refuses to boot on unsafe combinations: a live key in sandbox mode, a test key in live mode, swapped or identical keys, live mode without pilot data or the opt-in, mock payments with pilot data (`tests/unit/config.test.ts`).

## Documented operations used

| Operation | Method and path | Key | Used for |
|---|---|---|---|
| Initiate hosted checkout | `POST /api/v1/initiate` | public | Body: `transactionReference` (16–50 chars, unique), `amount` (naira), `currency` `NGN`, `checkoutCustomerData` (email, first and last name), `redirectUrl`, `metaData` (a JSON string). Returns `data.paymentRedirectUrl`. |
| Verify a checkout | `GET /api/v1/checkout/{transactionReference}/verify` | secret | Returns `status` (`pending`, `successful`, `failed`, `abandoned`, `reversed`, …), `amount`, `currency`, `domain` (`test`/`live`), `checkoutMetadata`. 404 = unknown reference. |

Not used, and why: refunds (`POST /api/v1/refund`) are recorded manually by support with evidence, because the documentation warns that the refund API's response "doesn't confirm that the customer has been refunded" for hosted-card payments; split payments and payouts are not enabled; see "Split payments" below.

## Payment lifecycle

1. **Hold.** The student reserves portions and a pickup slot (atomic, 10-minute TTL). No money yet.
2. **Initiate.** The server creates a payment attempt with a unique merchant reference (`CDN-XXXX-XXXX-PAYn`) and calls initiate. The network call happens outside any database transaction. A timeout is treated as "uncertain": Cadenro verifies the same reference before ever creating a new one, as the documentation advises.
3. **Pay.** The student pays on Novac's hosted page. Cadenro never sees card data.
4. **Verify.** The order page, the webhook and the background poller all lead to the same server-side verify call. A browser callback, query string or webhook body never marks anything paid.
5. **Classify and settle (one transaction).** Successful, right amount and currency, `domain` matching the mode, and nonce present: PRIMARY ledger entry, and the hold converts to an allocation exactly once. Any of the following goes to the ledger and opens a case instead of silently allocating:
   - a wrong amount (UNMATCHED, case opened);
   - a second success for the same order (EXCESS, case opened);
   - a payment arriving after the hold expired: Cadenro re-acquires capacity if possible, otherwise records a paid-unallocated case;
   - an unconfirmed origin: quarantined.
6. **Fulfil.** The kitchen sees verified demand and the planner's batches, marks the order preparing and then ready, and redeems the pickup code once.

## Webhooks

- **URL to enter in the Novac dashboard** (Settings → API settings → Webhook URL): `https://cadenro.vercel.app/api/v1/webhooks/novac`.
- Novac's webhooks are **unsigned** per the documentation. The only documented authenticity measure is the source IP `18.233.137.110`, which Novac says may change with notice.
- Cadenro therefore treats every webhook as an untrusted hint: it records the payload, answers `200` (as Novac requires), and calls verify itself. A forged webhook cannot mark an order paid. Requests from outside the allowlist are additionally rate-limited.
- If the webhook URL is not configured, nothing breaks. The order page verifies on return, and the poller retries pending attempts.

## Merchant binding (the nonce)

The verify response does not name a merchant account, and in the test environment the verify endpoint was observed to answer without checking the key. So Cadenro sends a per-attempt HMAC nonce in `metaData` at initiation and requires it back in `checkoutMetadata`. A "successful" verify without the matching nonce is quarantined as an unconfirmed account with a support case. It is never credited to a kitchen.

## Amounts

Cadenro stores integer kobo. Novac's REST API takes and returns decimal naira. Conversion is exact (`koboToNaira`, `nairaToKobo`), and an amount that is not a whole number of kobo is refused rather than rounded.

## Observed sandbox behaviour (11–12 December 2026)

- **A status check on an unpaid test checkout marks it "successful".** Novac's verify endpoint then reports `successful` with an **empty `channel`**, `transactionFee` 0, `expectedSettlementAmount` equal to the amount, no `transactionType`, and empty card fields. Once that has happened, the hosted page and the card-payment endpoint refuse a card ("Transaction Completed"). Fractional-naira amounts fail; sample prices are whole naira.
- **A checkout that was really paid looks different.** `channel` is `card`, Novac charges a fee (₦27 on ₦1,800), `transactionType` is `sale`, and the card's first six and last four digits are filled.
- Provider responses fetched on 12 December 2026 (personal and card values not recorded):

  | Reference | What happened | `status` | `channel` | fee | card digits |
  |---|---|---|---|---|---|
  | `CDN-8RKS-3WK9-PAY1` | QA audit: no card details entered | successful | *(empty)* | 0 | empty |
  | `CDN-BBCB-TYJR-PAY1` | hosted page never opened | successful | *(empty)* | 0 | empty |
  | `CDN-TNQ8-97J1-PAY1` | page opened, abandoned | successful | *(empty)* | 0 | empty |
  | `CDN-3649-X32K-PAY1` | smoke run, never paid | successful | *(empty)* | 0 | empty |
  | `CDN-JS26-2TF1-PAY1` | paid with the success test card | successful | card | 27 | filled |
  | `CDN-WVF6-WKR2-PAY1` | paid with the **failure** test card | successful | card | 7.5 | filled |

- **What Cadenro got wrong, and the fix.** Until 12 December, Cadenro credited any `successful` answer with the right amount, currency, environment and nonce. So an unpaid checkout that Novac's test environment had marked successful counted as paid. That was the QA audit's critical finding. Novac documents `channel` as "the payment channel used for the transaction (e.g. card, bank_transfer)". A `successful` answer with no channel is now treated as **pending**, recorded with provider status `successful_without_channel`, and never pays the order. The background poll also waits five minutes before its first check of a new checkout, so Cadenro's own check cannot settle a checkout while the student is still on Novac's page.
- **Novac's failure test card is accepted.** It produced a real card charge (`channel: card`) that verified successful, although Novac's testing guide says it "forces a transaction failure". This is a discrepancy in Novac's test environment and should be raised with Novac. A declined payment therefore cannot be produced there; Cadenro's handling of `failed` and `abandoned` is proven against Novac's documented responses with a stubbed HTTP layer.
- A repeated reference is rejected (`"Transaction record exist"`); the documented message is "Duplicate transaction reference."
- `checkoutMetadata` comes back as a re-serialised JSON string; the nonce survives intact.
- The hosted checkout URL is under `checkout.novacpayment.com`. Cadenro only redirects to `*.novacpayment.com` URLs.

## Testing: mock vs real sandbox

| Layer | What it proves | Provider |
|---|---|---|
| `tests/unit/novac-provider.test.ts` | Request shapes, amount conversion, response parsing, nonce | none (pure) |
| `tests/integration/novac.test.ts` | State machine, ledger, quarantine and late-payment rules under Novac's documented responses, on real PostgreSQL | **mocked** Novac HTTP (labelled as such) |
| `npm run novac:check` | Initiate and verify against the real test environment | **real Novac sandbox** |
| `npm run e2e:smoke` in sandbox mode | The full student → kitchen → pickup loop over HTTP | **real Novac sandbox** |

## Evidence (redacted)

The hosted sandbox smoke run against `https://cadenro.vercel.app` passed 77 of 77 checks. Three mock-only checks were skipped, each with its reason printed.

- Novac test reference **`CDN-HW7H-65AP-PAY1`**. Checkout was created at `https://checkout.novacpayment.com/pay/…`. Cadenro verified the payment and converted the hold to an allocation; re-verification was idempotent.
- The planner's paid demand rose from 28 to 29 portions, exactly the order's size.
- The kitchen marked the order preparing and then ready; the code was redeemed once and a duplicate scan was rejected (409).
- The ledger CSV row carries the reference and `novac_sandbox`.

No keys, card numbers or customer data appear in the evidence.

## Audit against the documentation (11 December 2026)

Checked against Novac's documentation at developer.novacpayment.com (initiate, verify, webhooks, testing, split payment).

How each row was verified:
- **Real sandbox:** run against Novac's test environment (`npm run novac:check`, the hosted smoke run, or the browser run).
- **Stubbed:** Novac's documented responses replayed through a fake HTTP layer, against real PostgreSQL.
- **Code:** read only, not executed.

| Requirement | How it was verified | Result and evidence |
|---|---|---|
| Hosted checkout opens and accepts a test card | Real sandbox, browser run | **Pass.** `CDN-JS26-2TF1`: Novac's hosted page, success card, "Payment Completed", redirect back to the order page |
| Paid only after server-side verify | Real sandbox + stubbed | **Pass.** The order read "Checking payment" after the redirect and changed only after verify. `novac.test.ts`: "stays unpaid while Novac says pending" and "a forged 'successful' webhook cannot pay an order" |
| Amount and currency checked | Stubbed | **Pass.** `novac.test.ts`: amount mismatch is recorded as unmatched money with a case, and the order stays unpaid. `payments.test.ts` T12. Fractional amounts are refused before any call (`novac:check`) |
| Test vs live domain checked | Stubbed | **Pass.** `novac.test.ts`: "quarantines a live-domain success seen by a sandbox deployment" |
| Merchant binding | Stubbed + real sandbox | **Pass.** The nonce survives Novac's round trip (`novac:check`). A success without it is quarantined (`novac.test.ts`) |
| Webhook source validation | Stubbed | **Pass in tests.** Only Novac's documented IP is trusted, and a webhook only triggers a verify; redelivery is recognised (`novac.test.ts`). **Not verified live:** the webhook URL is not yet set in the Novac dashboard |
| Idempotency | Stubbed + real sandbox | **Pass.** Concurrent verification gives exactly one ledger entry and one allocation (T10/T11). A lost create response resumes without a second charge (T13). Novac refused a duplicate reference (`novac:check`). The browser retry made no duplicate order |
| Failed payment | Stubbed only | **Pass in tests; not verifiable in the sandbox.** `novac.test.ts`: "keeps watching a failed Novac payment". In the real sandbox the failure card verified `successful` (above) |
| Abandoned payment | Stubbed only | **Not verifiable in the sandbox.** Abandoned checkouts settle `successful` on their own. Unpaid holds expire and release exactly once (T08) |
| Cancelled before paying | Real sandbox, browser run | **Pass.** `CDN-5XTD-141A`: "You were not charged"; the slot went back to 27 places |
| Expired reservation, late payment | Stubbed | **Pass.** T14a re-acquires the window if there is room; T14b opens a paid-unallocated case if full; T15 covers expiry racing verify |
| Reversal after success | Stubbed | **Pass.** `novac.test.ts`: a reversal opens a case and changes nothing silently |
| Reconciliation | Real sandbox | **Pass.** The background poller re-verifies pending attempts. The ledger CSV row carries the Novac reference and `novac_sandbox` (hosted smoke `CDN-3649-X32K-PAY1`) |
| Planner updates on payment | Real sandbox | **Pass.** The hosted smoke run checks that paid demand in the plan rises by exactly the order's size after verify |
| Collection once only | Real sandbox, browser run | **Pass.** The handover was confirmed, and the same code was then refused with "Already collected" |
| Real money disabled | Code + configuration | **Pass.** `PAYMENT_MODE=novac_sandbox`. Live mode also needs live keys, pilot data, `ENABLE_LIVE_CHECKOUT=true` and merchant authorisation, none of which are set |

### Split payments

Novac's split payment fits a campus marketplace. It sends each kitchen's share of a payment to the kitchen's own bank account at the moment of payment, and the platform fee to the primary account. Each kitchen is a sub-settlement account with a flat or percentage share, set up server-to-server with the secret key, and initiate accepts `splitPaymentTransactionInfo.splitDetails`.

It is **not enabled**, for three reasons:
- It needs each kitchen's real bank account, which needs onboarded merchants. Every kitchen today is sample data.
- It changes settlement on the Novac merchant account, which needs the account owner's authorisation.
- It moves money automatically. That is the unverified automated payout the product rules exclude until refunds, reversals and disputes have a tested path back from a kitchen's share.

The current design keeps one merchant account with a per-kitchen ledger, so split payment can be added later without changing order or ledger states.

## Security notes

- Keys live only in Vercel environment variables (marked sensitive) and the git-ignored `.env`. A repository scan before each push confirms that no key value is committed.
- The test keys were shared in a chat during setup. **Regenerate them in the Novac dashboard after testing**, then update the two Vercel variables and redeploy.
- Every Novac call has an 8-second timeout. Responses are schema-validated. Unknown statuses are treated as not paid.

## Rollback

Set `PAYMENT_MODE=mock` (sample data only) in Vercel and redeploy, or promote the previous deployment from the Vercel dashboard. Recorded payments and ledger rows are never deleted by a mode change.

## Modes

| Mode | Data | Money | Status |
|---|---|---|---|
| `mock` | sample only | none (simulated) | available |
| `novac_sandbox` | sample or pilot | none (Novac test environment) | **running in production** |
| `novac_live` | pilot only | real | not enabled: needs live keys, pilot data, `ENABLE_LIVE_CHECKOUT=true` and merchant authorisation |
