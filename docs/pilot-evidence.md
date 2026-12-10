# Pilot evidence

**Status: no pilot has run.** Last updated 10 December 2026.

Nothing in this repository, its seed data, its landing page or its documentation is a measurement of real usage. The figures visible in the application come from the fictional demo tenant and are labelled as such.

## What has been verified

- The complete payment-to-handover loop against a real PostgreSQL database with a labelled **mock** payment provider (see `test-report.md`).
- No real-money transaction, sandbox transaction, real vendor, real menu or real customer has been involved.

## Preconditions for a pilot (not met yet)

1. Official Novac documentation and sandbox credentials, then a passing T34 (`novac-contract.md`).
2. One consenting vendor with written pilot terms, payment account, menu and photo permissions.
3. A support and refund process with a monitored contact channel (the current support address is a placeholder).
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
