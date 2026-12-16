# Novac integration

**Status (11 December 2026):** Novac **test mode** is connected and running on the production deployment (`PAYMENT_MODE=novac_sandbox`). A real sandbox checkout was created, paid with Novac's documented test card, verified server-side by Cadenro and reflected in the kitchen's paid demand and planner. **Live mode is not enabled**: no real money has moved, and live mode needs pilot data, live keys and an explicit opt-in (see "Modes"). Since 15 December 2026, Novac's test-mode webhook also reaches production (see "Webhooks").

How payment verification fits the rest of the system is drawn in [ARCHITECTURE.md](../ARCHITECTURE.md#how-a-payment-is-verified); the tests behind each payment claim are listed in [TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md).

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

## Which Novac features Cadenro uses, and why

Checked on 16 December 2026 against Novac's developer documentation (developer.novacpayment.com).

Cadenro is pay-per-order. A student pays for one order from one kitchen, into one merchant account, and the kitchen cooks only after Cadenro has checked the payment with Novac. That needs three things from Novac:

| Used | Why we picked it |
|---|---|
| Hosted checkout (`POST /api/v1/initiate`) | Novac's own page takes the payment, so Cadenro never handles card details. Each payment attempt has its own reference; if Novac's answer is lost, the retry asks Novac about that same reference first, so nobody is charged twice. |
| Verify (`GET /api/v1/checkout/{ref}/verify`) | The only thing that turns an order paid. Cadenro checks the status, amount, currency, test or live, and its own per-payment code. A browser return or a webhook is never enough on its own. |
| Webhooks, with polling as a fallback | A fast signal to run the check above. Novac's webhooks are unsigned, so they only trigger verify; if none arrives, the poller keeps asking. |

The other Novac features we looked at, and why each is left out:

| Not used | Why not |
|---|---|
| Refund (`POST /api/v1/refund`) and partial refund (`POST /api/v1/partial-refund`) | Novac's refund guide says: "Don't use the refund API for apple_pay or hosted_card payments, or for card payments completed on the hosted page. Its response doesn't confirm that the customer has been refunded." Every Cadenro payment is made on the hosted page. The guide says to contact Novac support with the transaction reference instead, so support does that and records the refund in Cadenro with evidence. The refund pages also disagree with each other on which key to use, whether a full refund takes an amount, and in what unit. |
| Virtual accounts (`POST /api/v1/virtual-account`) | A bank account number Novac issues, for example one reserved for a customer, that people pay into by bank transfer. It suits a wallet that students top up. Cadenro has no wallet by design: each order is paid at checkout, so there is no balance to top up. |
| Transfers (`POST /api/v1/transfers`) | Transfers send money out to a bank account, which here would mean paying kitchens. Cadenro makes no automatic payouts: that needs live merchant approval, kitchens with checked bank accounts, and a tested path for payouts that fail or must be reversed. Until then each kitchen's share is kept in a per-kitchen ledger. |
| Split payment (`POST /api/v1/split-payment`) | Novac describes it as dividing "a single transaction's settlement between your primary account and one or more sub-settlement accounts". It is the planned way to pay each kitchen its share at the moment of payment, once kitchens are onboarded; see "Split payments" below. |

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
- **On 12 December 2026 nothing was delivered.** Vercel's request log showed no request to `/api/v1/webhooks/novac` after the test payments at 15:27, 15:29 and 15:31 UTC (`CDN-199M-RWVW-PAY1`, `CDN-0C2R-77TC-PAY1`, `CDN-J7XP-DGH8-PAY1`), because the URL was not yet entered in the Novac dashboard.
- **Delivering since 15 December 2026.** The account owner entered the URL as the **test** webhook (the live webhook and both callback URL fields are left empty: Cadenro sends its return address with each checkout). After a test payment that evening, Vercel's request log shows `POST /api/v1/webhooks/novac` at 22:18:50 UTC answered `200`, and four more by 00:02 UTC on 16 December, all answered `200`. Vercel's log records the country (US) but not the sender's address, so these log lines do not show which requests passed the address check; either way each one only prompted Cadenro's own verify call. There are no live keys, so there is no live webhook.

## Merchant binding (the nonce)

The verify response does not name a merchant account, and in the test environment the verify endpoint was observed to answer without checking the key. So Cadenro sends a per-attempt HMAC nonce in `metaData` at initiation and requires it back in `checkoutMetadata`. A "successful" verify without the matching nonce is quarantined as an unconfirmed account with a support case. It is never credited to a kitchen.

## Amounts

Cadenro stores integer kobo. Novac's REST API takes and returns decimal naira. Conversion is exact (`koboToNaira`, `nairaToKobo`), and an amount that is not a whole number of kobo is refused rather than rounded.

## Observed sandbox behaviour (11–12 December 2026)

- **A status check on an unpaid test checkout marks it "successful".** Novac's verify endpoint then reports `successful` with an **empty `channel`**, `transactionFee` 0, `expectedSettlementAmount` equal to the amount, no `transactionType`, and empty card fields. Once that has happened, the hosted page and the card-payment endpoint refuse a card ("Transaction Completed"). Fractional-naira amounts fail; sample prices are whole naira.
- **A checkout that was really paid looks different.** `channel` is `card`, Novac charges a fee (₦27 on ₦1,800), and `transactionType` is `sale`. The card's first six and last four digits are filled on some paid checkouts and empty on others, so Cadenro does not rely on them.
- Provider responses fetched on 12 December 2026 with Cadenro's server-side verify call (personal and card values not recorded):

  | Reference | What happened | `status` | `channel` | fee | card digits |
  |---|---|---|---|---|---|
  | `CDN-8RKS-3WK9-PAY1` | QA audit: no card details entered | successful | *(empty)* | 0 | empty |
  | `CDN-BBCB-TYJR-PAY1` | hosted page never opened | successful | *(empty)* | 0 | empty |
  | `CDN-TNQ8-97J1-PAY1` | page opened, abandoned | successful | *(empty)* | 0 | empty |
  | `CDN-3649-X32K-PAY1` | smoke run, never paid | successful | *(empty)* | 0 | empty |
  | `CDN-JS26-2TF1-PAY1` | paid with the success test card | successful | card | 27 | filled |
  | `CDN-WVF6-WKR2-PAY1` | paid with the **failure** test card | successful | card | 7.5 | filled |
  | `CDN-HW7H-65AP-PAY1` | smoke run of 11 December, never paid (see below) | successful | *(empty)* | 0 | empty |
  | `CDN-WS6Q-J7QE-PAY1` | production smoke after the fix, deliberately left unpaid | successful | *(empty)* | 0 | empty |
  | `CDN-3SKW-JQKA-PAY1` | production smoke after the fix, paid with the success test card | successful | card | 25.5 | empty |
  | `CDN-A6MW-PTAM-PAY1` | production browser run after the fix, success test card on the hosted page | successful | card | 7.5 | empty |
  | `CDN-199M-RWVW-PAY1` | production, event booking (₦54,000) paid on the hosted page | successful | card | 810 | empty |
  | `CDN-0C2R-77TC-PAY1` | production browser journey, 12 December evening | successful | card | 7.5 | empty |
  | `CDN-J7XP-DGH8-PAY1` | production, six simultaneous verify calls after paying | successful | card | 22.5 | empty |
  | `CDN-E2RM-W0YN-PAY1` | production smoke run, 12 December evening | successful | card | 25.5 | empty |

- **What Cadenro got wrong, and the fix.** Until 12 December, Cadenro credited any `successful` answer with the right amount, currency, environment and nonce. So an unpaid checkout that Novac's test environment had marked successful counted as paid. That was the QA audit's critical finding. Novac documents `channel` as "the payment channel used for the transaction (e.g. card, bank_transfer)". A `successful` answer with no channel is now treated as **pending**, recorded with provider status `successful_without_channel`, and never pays the order. The background poll also waits five minutes before its first check of a new checkout, so Cadenro's own check cannot settle a checkout while the student is still on Novac's page.
- **Earlier evidence was affected.** Until 12 December the hosted smoke run did not enter a card in Novac test mode. Its references, including `CDN-HW7H-65AP-PAY1`, which was cited for T34 on 11 December, verified only because Novac's test environment marks a checked checkout successful. They are not evidence of a payment. The smoke run now pays with Novac's documented success test card through the documented card-payment endpoint (`POST /api/v1/card-payment`, test public keys only). It also leaves a second checkout unpaid, checks that it stays unpaid, and cancels it.
- **Novac's failure test card is accepted.** It produced a real card charge (`channel: card`) that verified successful, although Novac's testing guide says it "forces a transaction failure". This is a discrepancy in Novac's test environment and should be raised with Novac. A declined payment therefore cannot be produced there; Cadenro's handling of `failed` and `abandoned` is proven against Novac's documented responses with a stubbed HTTP layer.
- A repeated reference is rejected (`"Transaction record exist"`); the documented message is "Duplicate transaction reference." Cadenro used to hit this itself when checkout was started for one order in two tabs at the same instant: the second request treated the first's in-flight attempt as a lost response, re-sent the same reference, and the attempt ended `UNKNOWN` with no checkout address for either tab (money was never at risk). Since commit `e3fd269` the second request waits for the first create to finish and reuses its address (T13b; HTTP race against the sandbox: one attempt, every request answered with the same address).
- **Timing from the development machine:** a checkout request through Cadenro took about 1.7 to 2.3 s, and a verify request about 2.7 to 3.3 s when six were sent at once; on production the same six verifies took about 1 s each.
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

Runs against `https://cadenro.vercel.app` on 12 December 2026, after the channel fix (commit `70ce9ee`):

- **Hosted smoke run: 81 of 81 checks passed.** Two checks that need the simulated provider (wrong amounts) were skipped, each with its reason printed.
  - **`CDN-3SKW-JQKA-PAY1`** was paid with Novac's documented success test card. Novac reports `channel: card`, fee ₦25.50, `transactionType: sale`. Cadenro verified it and converted the hold once; re-verification was idempotent. The planner's paid demand rose by exactly the order's size. The kitchen marked it preparing and then ready. The code was redeemed once (201), a second scan was refused (409 `ALREADY_COLLECTED`), and another student got 404. The ledger CSV row carries the reference and `novac_sandbox`.
  - **`CDN-WS6Q-J7QE-PAY1`** was left unpaid. Novac's test environment answered `successful` with no channel; Cadenro kept the order at PENDING/HELD (provider status `successful_without_channel`), and cancelling it returned 200.
- **Browser runs on Novac's hosted page:** **`CDN-A6MW-PTAM-PAY1`**, **`CDN-2PKH-69WN-PAY1`** and **`CDN-4S4Z-ZXKA-PAY1`** were paid with the success test card on `checkout.novacpayment.com`, which shows Novac's test-environment banner. Novac reports each as `channel: card`, fee ₦7.50, `sale`, and Cadenro verified each one. In the run for `CDN-4S4Z-ZXKA` the order read "Checking payment" on return, then turned paid. The kitchen prepared it and marked it ready, the code was redeemed once, and a second scan was refused.
- **Cancelled before paying:** `CDN-8ZXC-SJW3` was reserved and cancelled in the browser. The order shows as cancelled with nothing charged, the server state is UNPAID, and Novac has no record of the reference. A second order cancelled the same way over the API shows "Order cancelled" and "Order total" on its checkout page, where before cancelling it showed "Total to pay".

Runs against `https://cadenro.vercel.app` on 12 December 2026, evening (commit `e3fd269`):

- **Hosted smoke run: 81 of 81** (2 simulator-only checks skipped). `CDN-E2RM-W0YN-PAY1` paid and verified; `CDN-ZM33-GV59-PAY1` left unpaid stayed unpaid and was cancelled.
- **Event booking paid through Novac:** `CDN-199M-RWVW-PAY1`, ₦54,000 for 30 portions, accepted from a quotation, paid on the hosted page, verified, then confirmed on the enquiry and on the kitchen's orders and plan.
- **Concurrency against the sandbox:** four checkouts at once with one key and three with different keys each produced one attempt and the same address; six verify calls at once after paying `CDN-J7XP-DGH8-PAY1` produced one verified attempt and one ledger line.
- **Webhook:** none delivered that day; the URL was entered on 15 December (see "Webhooks").

Hosted smoke references from before 12 December (for example `CDN-HW7H-65AP-PAY1`) are not payment evidence; see "Earlier evidence was affected" above.

No keys, card numbers or customer data appear in the evidence.

## Audit against the documentation (11 December 2026, updated 12 December)

Checked against Novac's documentation at developer.novacpayment.com (initiate, verify, webhooks, testing, split payment).

How each row was verified:
- **Real sandbox:** run against Novac's test environment (`npm run novac:check`, the hosted smoke run, or the browser run).
- **Stubbed:** Novac's documented responses replayed through a fake HTTP layer, against real PostgreSQL.
- **Code:** read only, not executed.

| Requirement | How it was verified | Result and evidence |
|---|---|---|
| Hosted checkout opens and accepts a test card | Real sandbox, browser run | **Pass.** `CDN-JS26-2TF1` (11 December) and `CDN-A6MW-PTAM` on production after the fix (12 December): Novac's hosted page, success card, "Payment Completed", `channel: card` |
| Paid only after server-side verify | Real sandbox + stubbed | **Failed until 12 December; passes after the fix.** The QA audit's `CDN-8RKS-3WK9-PAY1` turned paid with no card entered, because Novac's test environment answers `successful` (with no channel) for a checked, unpaid checkout. Now a `successful` answer must name a payment channel. On production, unpaid `CDN-WS6Q-J7QE` stayed PENDING/HELD and card-paid `CDN-3SKW-JQKA` verified. `novac.test.ts`: "a 'successful' answer naming no payment channel … leaves the order unpaid", "stays unpaid while Novac says pending" and "a forged 'successful' webhook cannot pay an order" |
| Amount and currency checked | Stubbed | **Pass.** `novac.test.ts`: amount mismatch is recorded as unmatched money with a case, and the order stays unpaid. `payments.test.ts` T12. Fractional amounts are refused before any call (`novac:check`) |
| Test vs live domain checked | Stubbed | **Pass.** `novac.test.ts`: "quarantines a live-domain success seen by a sandbox deployment" |
| Merchant binding | Stubbed + real sandbox | **Pass.** The nonce survives Novac's round trip (`novac:check`). A success without it is quarantined (`novac.test.ts`) |
| Webhook source validation | Stubbed | **Pass in tests.** Only Novac's documented IP is trusted, and a webhook only triggers a verify; redelivery is recognised (`novac.test.ts`). **Delivered live in test mode:** five webhooks reached production on 15 and 16 December, each answered 200 (see "Webhooks"); the request log does not show their source address |
| Idempotency | Stubbed + real sandbox | **Pass.** Concurrent verification gives exactly one ledger entry and one allocation (T10/T11). A lost create response resumes without a second charge (T13). Novac refused a duplicate reference (`novac:check`). The browser retry made no duplicate order |
| Failed payment | Stubbed only | **Pass in tests; not verifiable in the sandbox.** `novac.test.ts`: "keeps watching a failed Novac payment". In the real sandbox the failure card verified `successful` (above) |
| Abandoned payment | Real sandbox + stubbed | **Pass.** Novac's test environment answers `successful` with no channel for an abandoned checkout once it is checked. Cadenro keeps it unpaid (`CDN-WS6Q-J7QE`), and the poll waits five minutes before its first check of a new checkout. Unpaid holds expire and release exactly once (T08). Novac's documented `abandoned` status is covered with stubbed responses only |
| Cancelled before paying | Real sandbox, browser run | **Pass.** `CDN-5XTD-141A`: "You were not charged"; the slot went back to 27 places |
| Expired reservation, late payment | Stubbed | **Pass.** T14a re-acquires the window if there is room; T14b opens a paid-unallocated case if full; T15 covers expiry racing verify |
| Reversal after success | Stubbed | **Pass.** `novac.test.ts`: a reversal opens a case and changes nothing silently |
| Reconciliation | Real sandbox + stubbed | **Pass.** The background poller re-verifies pending attempts, starting five minutes after a checkout is created (`novac.test.ts`: "the background poll leaves a checkout alone for its first minutes"). The ledger CSV row carries the Novac reference and `novac_sandbox` (production smoke `CDN-3SKW-JQKA-PAY1`, paid by card) |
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
- The test keys shared in a chat during setup have been regenerated by the account owner and replaced in Vercel.
- Every Novac call has an 8-second timeout. Responses are schema-validated. Unknown statuses are treated as not paid.

## Rollback

Set `PAYMENT_MODE=mock` (sample data only) in Vercel and redeploy, or promote the previous deployment from the Vercel dashboard. Recorded payments and ledger rows are never deleted by a mode change.

## Modes

| Mode | Data | Money | Status |
|---|---|---|---|
| `mock` | sample only | none (simulated) | available |
| `novac_sandbox` | sample or pilot | none (Novac test environment) | **running in production** |
| `novac_live` | pilot only | real | not enabled: needs live keys, pilot data, `ENABLE_LIVE_CHECKOUT=true` and merchant authorisation |
