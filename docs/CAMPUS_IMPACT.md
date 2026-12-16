<!-- Source: PROJECT_MANIFEST.json. Edit the manifest, then run npm run docs:generate; npm run docs:check fails while this file is out of date. -->

# Campus impact

The problem on campus, the research behind it and what that research cannot show, who Cadenro is for, and how we will measure whether it helps. Nothing here is a measured result unless it says so.

[Live app](https://cadenro.vercel.app) · [Why we built Cadenro](https://cadenro.vercel.app/project) · [README](../README.md) · [Project overview](../PROJECT.md) · [Architecture](../ARCHITECTURE.md)

## The problem

On campus, demand for food arrives in spikes: in the short break between lectures, and in the evening when students are back at the hostels. Everyone arrives at once, the queue is longest exactly when students want to eat, and the meal they came for may already be gone. Kitchens have no orders in advance, so they decide how much to cook from experience. Cook too little and they sell out and turn students away; cook too much and the food and the money it cost are wasted.

### Why we chose it

- It happens every day, to almost every student who buys food on campus, and to every kitchen that serves them.
- It has three sides that software can connect but that are usually handled separately: the student's time, the kitchen's cooking decisions, and the money in between.
- A verified payment is the strongest demand signal a kitchen can get. The challenge asked for a real campus problem solved with the Novac Payment API, and in this problem the payment is not a checkout bolted on at the end: it is the input the kitchen plans from.

### Why it matters at OAU

- OAU is a large residential campus. Meal times are set by the lecture timetable during the day and by hostel life at night, so many students want food at the same moments.
- Campus kitchens are small operators. A wrong guess about quantity is lost money or lost sales for them, not a rounding error.
- Demand moves with the campus calendar. In December 2025, OAU Peeps News Agency reported campus vendors losing sales during convocation, and one vendor said they now cook less each day to avoid waste. That is one news report, not a survey, but it is the kind of swing a kitchen cannot see coming without orders in advance.

### What students run into

- **Everyone is free at once.** The break between lectures and the evening at the hostels concentrate demand into short windows, so the queue is longest when time is shortest.
- **Sold out after the wait.** A student held up by a late lecture, or ordering late at night, can queue and still find the dish gone.
- **No way to hold a plate.** Without a reservation, nothing keeps a meal for a student before they arrive.
- **Paying ahead is informal.** Paying a vendor ahead by transfer depends on someone confirming it by hand, and it is not tied to a pickup time.

### What kitchens run into

- **Cooking from a guess.** With no orders in advance, the quantity to cook is an estimate: too little sells out, too much is wasted.
- **Demand that swings.** Events such as convocation change who is on campus and what sells.
- **Checking payments by hand.** Confirming informal transfers takes time at the busiest moment and is easy to get wrong.
- **Catering by chat.** Requests for event food arrive as messages, with no structured quotation and no check that the kitchen can cook it in time alongside its other orders.

> These pain points come from everyday life at OAU, where the team lead studies, and from the sources below. We have not yet run structured interviews or a survey; the questions we would ask are in docs/RESEARCH.md, section 7. The team has visited one food seller, Peter, to show him Cadenro: one conversation, not a partnership or a pilot.

## Research behind the problem

Each source is quoted for what it found and held to what it cannot show.

### Food waste from a university campus in the Middle East: drivers, composition, and resource recovery potential

Abdelaal, McKay and Mackey. *Waste Management 98:14–20*, 2019-10. peer-reviewed study. <https://doi.org/10.1016/j.wasman.2019.08.007>

**What it found.** About 329.5 kg of food waste a day at the campus food outlets the study sampled in Qatar; overproduction was the main driver.

**What it does not show.** Another campus and another kind of food service. It is not an estimate of waste at OAU and not evidence that Cadenro reduces waste.

### A three-year longitudinal study on the use of pre-ordering in a university canteen

Migliavada, Ricci and Torri. *Appetite 163:105203*, 2021-08. peer-reviewed study. <https://doi.org/10.1016/j.appet.2021.105203>

**What it found.** Across 946 students over three years at an Italian university canteen, pre-ordering on its own could create meals that were never collected.

**What it does not show.** One canteen in Italy. We use it as a design lesson: collection has to be recorded, not assumed.

### Reporter's Diary: Campus Food Vendors Decry Low Sales Amidst Convocation Rice Frenzy

Olusina, OAU Peeps News Agency. *OAU Peeps News Agency*, 2025-12-13. news report. <https://www.oaupeeps.org/2025/12/reporters-diary-campus-food-vendors.html>

**What it found.** Campus vendors reported low sales during convocation, and one vendor cut the quantity cooked each day to avoid waste.

**What it does not show.** A single news report with vendor interviews, not a representative survey or a measurement of waste.

## What students and kitchens do today

| Option | How it works | Where it falls short |
|---|---|---|
| Walk-in queue at the counter | Students arrive, order, pay and wait in one line; the kitchen cooks ahead from experience. | Nobody knows what is left or how long the wait is until they are in the line, and the kitchen learns the day's demand only after it has cooked. |
| Informal pre-orders by chat and bank transfer | A student messages the vendor and sends a transfer; the vendor checks the transfer and sets food aside. | Each payment is confirmed by hand, nothing limits how many orders are accepted for a time, and the orders do not become a cooking plan. |
| Food delivery marketplaces | Customers order from many restaurants and a courier brings the food. | Cadenro does not compete on delivery. It is built for pickup at the kitchen and for turning paid orders into the kitchen's own cooking plan. |
| Pre-ordering on its own | Orders are taken ahead, but collection is not tracked. | The 2021 Italian canteen study found pre-ordering alone can leave meals uncollected. Cadenro records each handover with a single-use code and marks no-shows. |

## Who it is for

- **Students.** A meal they can count on, at a time that fits their lectures or their evening, without queueing on a guess.
- **Campus kitchens.** To know what is already paid for and how to cook it in time, and to stop checking payments by hand.
- **Event organisers.** Food for a department event, association meeting or celebration, quoted by a kitchen that has checked it can cook it.
- **Platform support.** A case queue and an audit trail for every payment that does not match its order.

### Personas

These personas are illustrative composites written to design against. They are not real people and not research findings.

#### The student with back-to-back lectures (illustrative)

Has 30 minutes between a 10:00 and a 12:00 class and no time to queue and gamble.

- Reserve a specific dish for a specific pickup time
- Know the moment it is ready
- Collect it without waiting in the ordering line

**How Cadenro helps.** Reserves the plate and the pickup place in one step, pays through Novac, and gets a ready notification with a pickup code.

#### The student ordering at night from the hostel (illustrative)

Wants dinner after studying, when the kitchens near the hostels are busiest and popular dishes run out.

- See which evening pickup times still have room
- Hold the meal before walking over

**How Cadenro helps.** Shows only pickup times with room, and the hold keeps the portion while the student pays.

#### The kitchen owner (illustrative)

Runs a small campus kitchen with two or three cooking stations and a fixed amount of time before each rush.

- Know how much is already paid for
- Know what to start first and when
- See trouble before it happens

**How Cadenro helps.** Shows paid demand separately from unpaid holds and turns it into batches with start times, and says plainly when paid plates cannot be ready in time.

#### The association organiser (illustrative)

Needs food for 40 people at a Friday meeting.

- A clear quotation
- Confidence the kitchen can deliver
- One payment and one collection

**How Cadenro helps.** Sends an enquiry, discusses it with the kitchen in a thread, accepts a quotation the planner has checked, pays through Novac and collects with one code.

#### The pickup staff member (illustrative)

Hands over orders at the counter during the rush.

- Confirm the right order goes to the right person, once

**How Cadenro helps.** Scans or types the pickup code, sees a short preview, confirms the handover; a second scan of the same code is refused.

## Use cases

Each use case is a hypothetical example of how the product is meant to be used. None describes an observed order.

- **Lunch between lectures** (hypothetical). At 10:40 a student reserves jollof rice for the 12:15 pickup window, pays on Novac's checkout and goes to class. The kitchen's plan already counts the plate. At 12:05 the order turns Ready and the student's phone shows the pickup code. At 12:20 the pickup staff scan it and the handover is recorded on both accounts.
- **Dinner at night, back at the hostels** (hypothetical). A student leaving the library reserves a plate for an evening window at a kitchen near the hostels. Only windows with room are offered, so the student never walks over to find the dish gone.
- **Food for a department event** (hypothetical). An organiser asks a kitchen for 30 portions on Friday at 13:00. The kitchen builds a quotation and checks capacity: the planner confirms the event can be cooked alongside the kitchen's paid orders. The organiser accepts, which holds the kitchen's time for 30 minutes, and pays through Novac. Once Cadenro has verified the payment, the 30 portions appear in the kitchen's plan and on its board like any order, and are collected with one code.
- **Two students, one plate** (hypothetical). Two students reserve the last portion of a dish at the same moment. The database decides: exactly one hold succeeds, the other student is told it is gone, and nobody is charged for a plate that does not exist.
- **A payment that arrives late** (hypothetical). A student pays after the 10-minute hold has expired. If the window still has room, Cadenro takes the place back once. If it has filled, Cadenro records a paid-unallocated case for support. The place is never sold twice and the payment is never lost.
- **The pickup rush** (hypothetical). During the rush a code is scanned twice, once by mistake. The first scan completes the handover; the second is refused as already collected. A code from another kitchen is refused as invalid.

## Impact

> **Measured so far.** Nothing yet. No pilot has run, so there is no measured effect on waste, sales, waiting time or money. Every potential above is a hypothesis to test.

### What it changes in practice

- For a student: a meal and a pickup time that are held while they pay, a clear signal when it is ready, and a handover that takes a scan instead of a second queue.
- For a kitchen: the day's paid demand before cooking starts, a plan with start times per station, an honest warning when paid plates are at risk, catering quotations it knows it can deliver, and payments it never has to check by hand.

### Economic potential (not measured)

- Kitchens could sell more of what they cook and cook less of what they do not sell, because part of each day's demand is known and paid before cooking starts.
- Kitchens could stop losing time and money to transfers checked by hand.
- Catering bookings are larger orders a small kitchen can accept with confidence, because capacity is checked before it commits.

### Environmental potential (not measured)

- Less overproduction should mean less food wasted, the main driver of campus food waste in the Qatar study. Recording collection and no-shows avoids the uncollected-meal problem the Italian study found.

### How we will measure it

1. Completed, independently confirmed orders, excluding test orders
2. Ready-on-time rate against the promised pickup time
3. Pickup wait from recorded arrival to handover
4. Prepared, sold and leftover portions per dish and day, before and during the pilot
5. Answers to the public feedback form at /feedback (ratings, whether people would use Cadenro, what they would change), counting only people outside the team
