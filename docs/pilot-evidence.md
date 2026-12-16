# Pilot evidence

**Status: no pilot has run.** Last updated 16 December 2026.

Nothing in this repository, its seed data, its landing page or its documentation is a measurement of real usage. The figures visible in the application come from the fictional demo tenant and are labelled as such.

## What has been verified

- The complete payment-to-handover loop against a real PostgreSQL database with a labelled **mock** payment provider (see `test-report.md`), and on the hosted site with Novac's test environment and test cards (`NOVAC_INTEGRATION.md`).
- No real-money transaction, real vendor menu or real customer order has been involved.

## Conversations and feedback

- **One food seller.** Before 16 December 2026 the team visited a food seller, Peter, and showed him Cadenro. He then answered the public feedback form as a kitchen or food seller, from his own account: he had looked around rather than ordered, rated it 5 out of 5 overall, said he would use it, and agreed to be quoted. His answer is shown on `/project`, first name only, with his agreement. This is one conversation: there is no partnership, written terms, menu, payment account or order.
- **Feedback form answers** are counted at `/admin/feedback`; only answers from people outside the team count, and the form cannot tell people apart (`KNOWN_LIMITATIONS.md`).

## Preconditions for a pilot (not met yet)

1. Official Novac documentation and sandbox credentials, then a passing T34 (`novac-contract.md`). Met for Novac's test environment; live keys and merchant approval are not in place.
2. One consenting vendor with written pilot terms, payment account, menu and photo permissions.
3. A support and refund process with a monitored contact channel (the current support address is the team lead's own inbox; a pilot needs a shared channel and a refund process).
4. Tester consent and a `DATA_MODE=pilot` deployment separate from the demo database.

## Measurement plan (what would be recorded, and how)

| Metric | Source | Note |
|---|---|---|
| Completed verified orders | `orders` with `payment_state = VERIFIED` and `fulfillment_state = COLLECTED`, `data_mode = pilot` | Excludes demo data by construction |
| Ready-on-time rate | `ready_at` vs `promised_start` | Per order |
| Measured pickup wait | `arrival_events.recorded_at` (staff "Student arrived") to `collected_at` | Only when arrival is recorded independently |
| Prepared vs sold vs leftover | Vendor-entered end-of-day counts vs allocated portions | Requires a simple end-of-day form (not built) |
| Exceptions | `support_cases` by type | Paid-unallocated, mismatches, no-shows, fulfilment exceptions |

Simulated and measured figures will be reported separately. Until a pilot runs, no reduction in waste, waiting time or revenue change is claimed.
