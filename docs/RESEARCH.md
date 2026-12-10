# DEMANOVA — Evidence, benchmark and integration research

**Research date:** 10 December 2026 | **Team:** Outlier

## 1. Source hierarchy and constraints

The user-provided project context (`Pasted text(20261210-012637).txt`) defines the branding, target market, vision, feature priorities, case-study leads, pilot targets and benchmark. This document verifies accessible public evidence and records what is unresolved. The PRD/TRD make additional proposed engineering decisions, not claims about existing functionality. Links below are provided so the implementation agent and pitch author can inspect original sources. Do not use the user-provided brief as proof of external facts without corroboration.

## 2. Competition

- Organizer account: [GDG OAU on X](https://x.com/GDGOAU). The public announcement was accessible via an indexed mirror: https://xitter.cf/GDGOAU . It describes a three-person team, software addressing an OAU campus problem, Novac Payment API integration, and 7–15 December 2026 event dates; announced prizes total ₦225,000 (₦100,000 / ₦75,000 / ₦50,000).
- Registration portal: https://build.gdgoau.com/ — not accessible through the research browser at time of check. Confirm actual deadline time, deliverables, judging rubric and reuse/eligibility rules directly. The prize amounts are organizer-announced, not independently guaranteed. No official judging weights were retrieved.
- Travidox is identified as last year's winning benchmark in the user's brief; that winner claim was not independently corroborated. Do not present it as verified in pitch materials.

## 3. Travidox public feature inventory and translation

Source: [Travidox public landing page](https://travidox.vercel.app/), retrieved 10 December 2026. The HTML/public text was accessible. No authenticated dashboard, source code, private architecture or independent validation of its functionality/traction was obtained. This is a feature-presentation benchmark, not an audit or a pixel-perfect design reference.

| Observed public presentation | Original Demanova equivalent |
|---|---|
| Market data loading/hero and primary CTA | Vendor availability strip, clear student and vendor CTAs, layered product preview |
| Three feature highlights | Verified demand, pickup capacity, intelligent preparation |
| Fractional investing showcase | Actual menu cards, prices and available pickup windows |
| Learning/certification feature | Vendor operational and payment-safety guides, no fake credentials |
| Gamification, progress and XP preview | Optional genuine loyalty or service progress; no fictional balances or cash redemption |
| Trading automation explanation and control | Human-approved production planning preview and vendor controls |
| Market chart and financial news | Paid demand and estimated demand by time, kitchen operations context |
| Security center and alert cards | Payment verification, QR safety, support and reconciliation transparency |
| Social-proof/impact section | Measured pilot outcomes only, otherwise pilot objectives and definitions |
| AI market insights and alerts | Grounded demand/stock/late-order recommendations and explained risk alerts |
| Community and discussion section | Actual campus vendor guides, feedback and onboarding; no fake social posts |
| FAQ, newsletter, footer | Useful FAQ, optional consented mailing list if implemented, working legal/help links |

Do not copy Travidox's code, assets, text, brand, product claims or investment mechanics. Do not reuse its displayed user counts, asset totals or uptime claims as Demanova targets or achievements. Inspect visual screenshots manually in a browser if exact layout comparisons are needed; public text retrieval alone did not verify typography/spacing or private routes.

## 4. Evidence suitable for pitch (with limits)

### Qatar — campus food overproduction

Abdelaal, A. H., McKay, G., & Mackey, H. R. (2019). *Food waste from a university campus in the Middle East: Drivers, composition, and resource recovery potential*. Waste Management, 98, 14–20. Published October 2019. DOI: https://doi.org/10.1016/j.wasman.2019.08.007 ; abstract: https://pubmed.ncbi.nlm.nih.gov/31421485/ ; institutional record: https://elmi.hbku.edu.qa/en/publications/food-waste-from-a-university-campus-in-the-middle-east-drivers-co/ .

The researchers sampled food-service locations at a university campus in Qatar and estimated approximately 329.5 kg of waste per day at those sampled locations (around 80 tonnes annually in their study). They identified overproduction as the main source of excessive waste in that setting. This is evidence that demand estimation can matter for institutional food operators; it is not an estimate of OAU waste or proof that Demanova prevents it. The setting included buffet-style service and differs from OAU's small vendors. Cite the study year, location and sampling scope on any pitch slide.

### Italy — preordering is not enough

Migliavada, R., Ricci, F. Z., & Torri, L. (2021). *A three-year longitudinal study on the use of pre-ordering in a university canteen*. Appetite, 163, 105203. Published August 2021. DOI: https://doi.org/10.1016/j.appet.2021.105203 ; abstract: https://pubmed.ncbi.nlm.nih.gov/33741449/ ; study page: https://www.sciencedirect.com/science/article/abs/pii/S0195666321001100 .

The authors analyzed meal-booking patterns among 946 students over three years at the University of Gastronomic Sciences of Pollenzo. Their findings suggested that pre-ordering may create additional uncollected orders, potentially contributing to waste. This supports tracking collection and no-shows rather than treating booking as equivalent to consumption. The authors note setting-specific limitations; do not imply proven causation or universal effects.

### OAU — local demand volatility

Olusina, E. (13 December 2025). *Reporter’s Diary: Campus Food Vendors Decry Low Sales Amidst Convocation Rice Frenzy*. OAU Peeps News Agency. https://www.oaupeeps.org/2025/12/reporters-diary-campus-food-vendors.html .

The campus report describes a drop in patronage during convocation and interviews vendors, including one who said they reduced the quantity prepared daily to avoid wastage. This is relevant local anecdotal evidence that special events affect vendor demand. It is not a representative campus survey or quantified waste study. Validate with fresh interviews; do not use vendor names/logos in product without permission.

OAU's official 2026 notice dates the 50th convocation to 10–12 December 2026: https://oauife.edu.ng/obafemi-awolowo-university-50th-convocation-gate-charges-and-photography-instructions/ (19 November 2026). This is useful context for pilot timing; the current event's actual demand effect must be measured, not inferred from the 2025 story. Annotate baseline and pilot periods accordingly.

### South Africa — unverified lead

The supplied brief mentions University of the Free State campus-food waiting-time reports. A reliable matching original source was not retrieved. Do not include a specific UFS waiting-time figure, quotation or claim in the deck until verified. Use the three verified sources above instead, supplemented by local measurement of waiting time.

## 5. Novac provider evidence

Official marketing site: https://www.novacpayment.com/ (also https://www.novacpayment.com/novacpayment). It advertises payment services, business onboarding and developer integration tools. The accessible material does not establish actual request/response schemas, endpoint URLs, authentication, webhook signing, amount units, test-mode access, refund or payout details. Treat all these as unknown until official documentation is obtained.

Actions: request the organizer-provided integration pack, developer docs and sandbox credentials; confirm merchant ownership, verification mechanisms, idempotency and refund/settlement scope. Store verified contract details in `docs/novac-contract.md`, never credentials. The adapter in TRD is Demanova's internal interface only, not an external Novac contract. A real documented sandbox transaction is required for integration evidence; a mock cannot satisfy this gate.

## 6. Competitors and differentiation hypotheses

The user brief names Tarra, Chowdeck, Foodics and Too Good To Go as relevant alternatives. No detailed feature-by-feature current competitor audit was completed for this package. Do not claim they lack forecasting, preordering, reconciliation or pickup tools. Position Demanova on its specific workflow for OAU small vendors, paid capacity reservation, explainable preparation planning and verified handover. If a comparative slide is used, verify each competitor feature from official sources and date the comparison. No unsupported “first” or “only” claim.

## 7. Local validation script and evidence collection

Ask vendor: How do you decide what quantity to cook? What time is demand highest? How do you manage sellouts, late arrivals and payment verification? How many portions were prepared/sold/left over in a recent service period? What would make paid preorders operationally useful? What capacity/lead time and refund policy can you safely honor? Would you permit a small pilot, menu photos and anonymous aggregate reporting?

Ask students: Where and when do you buy lunch? How long did you actually wait in a recent purchase? What happens when meals are sold out? Would you pay ahead for a specific pickup time? What would make you trust the service? Ask for optional consent; do not collect unnecessary identity information.

Suggested evidence record fields: date/time WAT, vendor code, consent status, service event/context, item, prepared, walk-in sold, paid preorder, collected, no-show, leftover/spoiled, measurement quality, arrival/handover timestamps, payment verification mode, notes. Report missing values, sample size, baseline period and pilot period. Keep identifiable raw records private; share only redacted/aggregated evidence with consent. Pilot target is one vendor, 10–20 testers and 20 completed orders if feasible, not achieved traction.

## 8. Pitch claims audit

Allowed: “The 2019 Qatar campus study identified overproduction as a major waste driver at its sampled food outlets”; “A 2021 study of 946 canteen users suggested preorders can increase uncollected meals”; “An OAU campus report documented convocation-related sales fluctuations”; “Demanova is designed to connect verified demand to preparation and collection.”

Not allowed without product evidence: “We reduce food waste by X%”; “We save students X minutes”; “Our model is X% accurate”; “X real customers or vendors use our platform”; “Novac integration is live”; “We are the only platform doing this”; “Travidox won last year” as a verified external fact. No fake statistics, case studies or judge scoring weights. Clearly separate estimates, external research, simulation, authorized sandbox and real pilot data.
