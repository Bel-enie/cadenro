# Novac Payment API contract — status: BLOCKED

**Last reviewed:** 10 December 2026

## Status

The real Novac integration is **not implemented**. No official API documentation, sandbox credentials or merchant account details were available in this workspace. Per AGENTS.md §3, nothing about Novac has been guessed: no endpoint URLs, auth headers, request fields, webhook signatures, amount units or SDK names appear anywhere in the code.

What exists instead:

- An internal adapter contract, `src/modules/payments/provider.ts` (Cadenro's own interface, not Novac's).
- A clearly labelled **mock provider**, `src/modules/payments/mock-provider.ts`, used only in `DATA_MODE=demo`. Every page that touches it shows a "Mock payments" badge. Its state lives in `mock_provider_transactions` and never represents money.
- Boot-time refusal of `PAYMENT_MODE=novac_sandbox` / `novac_live` while `NOVAC_ADAPTER_IMPLEMENTED` is `false` (`src/lib/config.ts`).

The mock satisfies no part of the competition's required integration. Acceptance test **T34** (real sandbox checkout + independent verification) is **BLOCKED**.

## What is needed to unblock

Request from the organizers / Novac through the team's secure channel (never pasted into chat or code):

| Capability | Required evidence before enabling |
|---|---|
| Authentication | Scheme, scopes, key storage, test/live separation |
| Create payment / checkout | Exact URL/method, fields, merchant-reference uniqueness, return-URL rules, expiry, idempotency behaviour |
| Independent verification | Lookup method, success/pending/failed semantics, amount unit (kobo vs naira), currency, merchant/reference checks |
| Webhook | Availability; raw signature algorithm/header; replay handling; event id; retry and acknowledgement rules |
| Refunds | Initiation/status endpoints or documented manual workflow |
| Settlement | Merchant account ownership; payout model |
| Limits | Rate limits, timeouts, environments, KYC/business permissions |

## Implementation plan once docs arrive

1. Record the documentation source, version and date here, with sanitized sample requests/responses.
2. Implement `src/modules/payments/novac-provider.ts` against documented operations only, with Zod-validated response schemas and a kobo/naira conversion decision recorded in `docs/DECISIONS.md`.
3. Set `NOVAC_ADAPTER_IMPLEMENTED = true`, add the webhook route only if a documented signature exists, else keep webhook as an untrusted hint that triggers independent verification.
4. Run T34 against the sandbox and attach redacted evidence (reference ids, amounts, timestamps; no keys, no customer data).

## Evidence

None yet. No sandbox transaction has been made. Do not describe the integration as live, tested or complete.
