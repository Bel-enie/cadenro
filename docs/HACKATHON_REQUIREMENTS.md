<!-- Source: PROJECT_MANIFEST.json. Edit the manifest, then run npm run docs:generate; npm run docs:check fails while this file is out of date. -->

# Hackathon requirements

How Cadenro answers each judging criterion, eligibility rule and submission item of Builders Jam 2026. The quoted text is the organisers' own; everything else points to code, tests or a recorded decision.

[Live app](https://cadenro.vercel.app) · [Why we built Cadenro](https://cadenro.vercel.app/project) · [README](../README.md) · [Project overview](../PROJECT.md) · [Architecture](../ARCHITECTURE.md)

The challenge, as GDG on Campus OAU states it: *"Build a software solution that solves a real problem on the OAU campus using the Novac Payment API."*

Read on 2026-12-15 from the event data the challenge page at https://build.gdgoau.com/ loads from its own API.

## Rules

- "Teams must have exactly 3 builders, and the team lead must be an OAU student. No solo entries."
- "Every project must use working Novac payments. Projects without them are disqualified."
- "Submit working software, not slides or ideas."
- "Original work only."

**What to submit.** "Your project name, what it does, the problem it solves, your code repository, a live link if you have one, and a demo."

**Deadline.** 16 December 2026, 11:59 PM West Africa Time (22:59 UTC).

**Judging.** 16 December 23:00 UTC to 17 December 22:00 UTC: judges test working builds, campus impact and live Novac payments.

## Judging criteria at a glance

| Criterion | Weight | Official description |
|---|---|---|
| Technical implementation | 40% | "Code quality, reliability and real Novac payment integration." |
| Creativity and innovation | 20% | "Original approach and smart use of technology." |
| Campus impact | 20% | "How directly it solves a real OAU student problem." |
| Presentation and demo | 20% | "Clear walkthrough and working live demonstration." |

## Technical implementation (40%)

**Official requirement.** "Code quality, reliability and real Novac payment integration."

**The problem it asks us to solve.** A food pre-order system handles money and a scarce physical resource (portions and pickup places) under bursts of simultaneous demand. It has to be right when two requests race, when a provider response is lost and when a payment arrives late.

**Our approach.** Business rules live in PostgreSQL constraints, row locks and unique indexes, and in small server modules with one transaction per decision. Novac is integrated through its documented initiate and verify calls only, with server-side verification as the single source of truth.

### Why we took this approach

- Constraints enforced by the database cannot be bypassed by a bug in one code path.
- Provider calls outside transactions keep a slow provider from holding locks.
- Strict verification means the kitchen's plan can trust what counts as paid.

### What we built for it

- Atomic holds and capacity counters
- Server-side Novac verification, ledger and cases
- Single-use signed pickup codes
- Fail-closed configuration
- Transactional outbox

### Evidence

- Nothing is oversold: two students racing for the last portion or pickup place, exactly one gets it (claim `no-oversell` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- The server sets every price; a changed menu is re-quoted, never charged silently (claim `server-prices` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- An order turns paid only after Cadenro asks the payment provider itself (claim `paid-after-verify` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- Wrong money is never posted silently: wrong amount, wrong merchant, foreign or reversed payments open a case (claim `wrong-money` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- A lost provider response or a checkout pressed in several tabs at once never leads to a second charge (claim `no-second-charge` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- A paid order is never dropped: late payments, expiry races, stale failures and outages keep it paid (claim `never-dropped` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- The kitchen can only cook paid orders, and only in order: preparing, then ready (claim `cook-paid-only` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- A pickup code works once, only at the right kitchen, and cannot be guessed or replayed (claim `pickup-once` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- One kitchen's staff cannot read or change another kitchen's menu, windows or orders (claim `tenant-isolation` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- A wrong configuration refuses to start: no simulated payments with real data, no live money without opt-in (claim `fail-closed-config` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- Kitchen notifications are delivered once, even when a handler crashes and retries (claim `notifications-once` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- The audit log is append-only (claim `append-only-audit` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))

### Where to look

[`db/migrations/0001_core.sql`](../db/migrations/0001_core.sql), [`src/modules/reservations/index.ts`](../src/modules/reservations/index.ts), [`src/modules/payments/verify.ts`](../src/modules/payments/verify.ts), [`src/modules/payments/novac-provider.ts`](../src/modules/payments/novac-provider.ts), [`src/modules/fulfilment/index.ts`](../src/modules/fulfilment/index.ts), [`src/lib/config.ts`](../src/lib/config.ts)

### How to verify

1. Run npm run judge: every gate and claim prints ✓ or ✕.
2. Or read the GitHub Actions runs: the same judge runs on every push to main (.github/workflows/judge.yml).
3. Pay on the live app with Novac's test card and watch the order wait for Cadenro's own check before it turns paid.
4. Read docs/NOVAC_INTEGRATION.md for the requirement-by-requirement audit against Novac's documentation.

**What this means.** A kitchen can cook from Cadenro's paid figures without double-checking them, and a student is never charged twice or for a plate that does not exist.

### Limits

- Novac test mode only, because live payments are not available to the team yet; they need merchant approval and will be switched on once available.
- Declines cannot be produced in Novac's test environment, so they are tested with stubbed responses.
- Novac's webhooks are unsigned, so a webhook only prompts Cadenro's own check; the first test-mode webhook reached production on 15 December 2026.

## Creativity and innovation (20%)

**Official requirement.** "Original approach and smart use of technology."

**The problem it asks us to solve.** Ordering apps treat payment as the end of the transaction, so the kitchen still cooks from a guess.

**Our approach.** Make the verified payment the input to production: confirmed demand feeds a deterministic planner, and catering quotations are checked by planning the kitchen's day with and without the event.

### Why we took this approach

- A paid order is the most reliable demand signal a small kitchen can get.
- A deterministic plan is explainable and testable; with no measured data yet, a forecast would be a guess presented as intelligence.

### What we built for it

- Verified-payment-driven planning
- Exact shortfall reporting
- Planner-checked catering quotations
- Defence against sandbox false positives

### Evidence

- The cooking plan is deterministic and states the exact shortfall instead of hiding it (claim `deterministic-plan` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- An event booking counts only after its payment is verified, and only the latest quotation can be accepted (claim `events-verified` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- An order turns paid only after Cadenro asks the payment provider itself (claim `paid-after-verify` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))

### Where to look

[`src/modules/planning/planner.ts`](../src/modules/planning/planner.ts), [`src/modules/events/capacity.ts`](../src/modules/events/capacity.ts), [`src/modules/payments/novac-provider.ts`](../src/modules/payments/novac-provider.ts)

### How to verify

1. Try the planner preview on the For kitchens page of the live site: it runs the same planner code on an illustrative scenario.
2. Read tests/unit/planner.test.ts and tests/integration/events.test.ts.

**What this means.** Kitchens get a plan they can follow and question, and they find out before promising an event whether they can cook it.

### Limits

- No forecasting or AI is built; the planner is a greedy heuristic, not a proven optimum.

## Campus impact (20%)

**Official requirement.** "How directly it solves a real OAU student problem."

**The problem it asks us to solve.** Students queue in short breaks and at night, find meals sold out and cannot hold a plate; kitchens guess quantities and lose sales or food when demand swings.

**Our approach.** Reserve a plate and a pickup time, pay through Novac, collect with a code; give kitchens paid demand and a plan before they cook; handle event catering through the same path.

### Why we took this approach

- The rush is set by lectures and hostel life, so a pickup time is worth more to a student than delivery.
- Small kitchens benefit most from knowing part of the day's demand in advance.

### What we built for it

- Pickup windows with live room
- Ready notifications and pickup codes
- Kitchen plan from paid demand
- Event and catering bookings

### Evidence

- Nothing is oversold: two students racing for the last portion or pickup place, exactly one gets it (claim `no-oversell` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- The cooking plan is deterministic and states the exact shortfall instead of hiding it (claim `deterministic-plan` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- An event booking counts only after its payment is verified, and only the latest quotation can be accepted (claim `events-verified` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))
- A pickup code works once, only at the right kitchen, and cannot be guessed or replayed (claim `pickup-once` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))

### Where to look

[`docs/CAMPUS_IMPACT.md`](CAMPUS_IMPACT.md), [`docs/RESEARCH.md`](RESEARCH.md)

### How to verify

1. Follow the student and kitchen journeys on the live site.
2. Read docs/CAMPUS_IMPACT.md for the problem, the evidence and its limits, and the pilot measurement plan.

**What this means.** If the pilot confirms it, students spend less of their break queueing and kitchens cook closer to what sells.

### Limits

- No pilot and no measured outcome yet.
- No structured student or vendor interviews yet; the team has visited one food seller to show him Cadenro, which is one conversation, not a partnership.
- The kitchens on the live site are sample data.

## Presentation and demo (20%)

**Official requirement.** "Clear walkthrough and working live demonstration."

**The problem it asks us to solve.** Judges have minutes to understand the product and check that it works.

**Our approach.** A live, deployed app with test accounts on the sign-in page; a three-minute judge guide; a two-browser demo script; this project overview; and one command that proves the technical claims.

### Why we took this approach

- A working demonstration on the real deployment is stronger than slides.
- Every claim in the walkthrough points to a test or a document.

### What we built for it

- Live deployment in Novac test mode
- JUDGE.md walkthrough
- docs/DEMO_GUIDE.md
- Public project overview at /project with machine-readable /project.json and /llms.txt

### Evidence

- The public description matches the code: every file and test it cites exists, the documents and public routes built from it are current, and its structured data claims no ratings, prices or user numbers (claim `docs-match-code` in [docs/TECHNICAL_EVIDENCE.md](TECHNICAL_EVIDENCE.md))

### Where to look

[`JUDGE.md`](../JUDGE.md), [`docs/DEMO_GUIDE.md`](DEMO_GUIDE.md), [`README.md`](../README.md)

### How to verify

1. Open https://cadenro.vercel.app and follow JUDGE.md.
2. Open https://cadenro.vercel.app/project.

**What this means.** Anyone can reproduce the demo on the live site or locally without the team present.

### Limits

- The demo depends on Novac's test environment being available.

## Eligibility

*Confirmed* means the repository or the live app shows it. *Needs manual verification* means it cannot be shown from the code and the team or the organisers must confirm it.

| Rule | Status | Evidence |
|---|---|---|
| Exactly 3 builders, no solo entries | needs manual verification | The three builders are Eniola Akingbade (team lead), Jayeoba Victor and David Adedeji, named in the README and on /project. The registration itself is on the Builders Jam portal. |
| The team lead is an OAU student | needs manual verification | The team lead, Eniola Akingbade, is an OAU student, as declared at registration. The repository can name the lead but cannot prove enrolment. |
| Working Novac payments | needs manual verification | Implemented and demonstrated in Novac test mode on the live site (docs/NOVAC_INTEGRATION.md). The judging step mentions live Novac payments; confirm with the organisers that test-mode payments meet this requirement, since live mode needs Novac's merchant approval. |
| Working software, not slides or ideas | confirmed | Deployed at https://cadenro.vercel.app; npm run judge runs every automated test. |
| Original work only | confirmed | The code is the team's own, written in this repository from 10 December 2026, after the event opened on 7 December (see the git history). Dependencies are open-source packages listed in package.json. The sources of some food photos are not yet confirmed (docs/photo-requests.md). |

## Submission checklist

| Item | Status | Value |
|---|---|---|
| Project name | ready | Cadenro |
| What it does | ready | Campus food you pay for ahead and collect on time, cooked from demand that has actually been paid for. |
| The problem it solves | ready | Students queue in short breaks and at night and find meals sold out; kitchens cook from guesses and lose sales or food when demand swings. |
| Code repository | ready | https://github.com/Bel-enie/cadenro |
| Live link | ready | https://cadenro.vercel.app |
| Demo | ready | A 2 minute 30 second recording of the live site in Novac test mode, docs/media/cadenro-demo.mp4 (recorded 15 and 16 December 2026), also on Google Drive: https://drive.google.com/file/d/1NAEJYxOtpVMAlJ-XCk6kiaGbswr6VMmY/view. The live demo follows JUDGE.md and docs/DEMO_GUIDE.md. |
| Submitted on build.gdgoau.com before the deadline | needs manual verification | 16 December 2026, 11:59 PM WAT |

## Last verified

Last checked on 2026-12-16. Checked against the code at commit 4804cce (homepage reviews with stars, pilot readiness on /project, feedback name correction) on 16 December 2026. GitHub Actions runs the same judge on every push: at 4804cce (run 49694498679), all 20 gates and 238 of 238 tests. Each run below names its own date and commit.

- **Local run** (2026-12-16, commit `4804cce`): `npm run judge`. All 20 gates passed: typecheck, lint, 238 of 238 tests, and all 17 claims. Recorded in [JUDGE.md](../JUDGE.md).
- **Hosted run** (2026-12-12, commit `e3fd269`): `npm run e2e:smoke against https://cadenro.vercel.app`. 81 of 81 checks passed in Novac test mode, with a card payment made with Novac's documented test card; 2 checks that need the payment simulator were skipped. Recorded in [docs/test-report.md](test-report.md).
