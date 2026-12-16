# Novac Payment API contract — status: CONNECTED (test mode)

**Last reviewed:** 12 December 2026; the features not used were checked again on 16 December 2026

The integration is implemented against Novac's official documentation and runs in Novac's **test environment** on the production deployment. Acceptance test **T34** (real sandbox checkout plus independent verification) is **DONE**, with evidence reference `CDN-3SKW-JQKA-PAY1` (paid with Novac's documented success test card, `channel: card`, 12 December 2026). The reference cited on 11 December, `CDN-HW7H-65AP-PAY1`, was never paid; see "Observed sandbox behaviour" in `NOVAC_INTEGRATION.md`.

Live payments are **not** enabled. They require live keys, `DATA_MODE=pilot`, `ENABLE_LIVE_CHECKOUT=true` and the merchant's authorisation.

The full contract as implemented is in [`NOVAC_INTEGRATION.md`](NOVAC_INTEGRATION.md). It covers:

- the operations used;
- the documented facts and the gaps in the documentation;
- webhook handling (unsigned, so treated as untrusted);
- the merchant-binding nonce;
- observed sandbox behaviour, evidence and rollback.

Not used, deliberately (the reasons are in "Which Novac features Cadenro uses, and why" in [`NOVAC_INTEGRATION.md`](NOVAC_INTEGRATION.md)):

- **Refund and partial refund.** Novac's refund guide says not to use the refund API for card payments completed on the hosted page, and that its response doesn't confirm the customer was refunded. Support asks Novac and records refunds manually with evidence.
- **Virtual accounts.** They suit a wallet that is topped up by bank transfer; Cadenro has no wallet, each order is paid at checkout.
- **Transfers, split payments and other payouts.** No unverified automated payout.
- **Webhook signatures.** None are documented.
