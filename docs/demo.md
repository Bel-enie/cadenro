# Demo script

Everything in this script runs in **demo mode** (`DATA_MODE=demo`, with `PAYMENT_MODE=mock` locally or `novac_sandbox` on the hosted site). At the owner's request the interface carries no per-card labels: one line at the bottom of every page says the menus, prices and reviews are illustrative and that payments are simulated or run in Novac test mode, and checkout repeats it. All vendors, meals, people and payments are fictional. No real money moves. This is not evidence of a working Novac integration (see `novac-contract.md`).

A hosted copy of the same demo runs at **https://cadenro.vercel.app** with the same fictional accounts; the local steps below are only needed to run it on your own machine.

## Start

```bash
npm run db:start          # terminal 1, keep running
npm run db:migrate && npm run db:seed
npm run dev               # terminal 2 → http://localhost:3000
```

`npm run db:seed` prints the accounts below. The seed is idempotent for accounts and vendors and creates a new demo service day each time; use `npm run demo:reset` to clear and re-seed the sample tenant (accounts and sign-ins are kept; it refuses to run outside demo mode).

## Fictional accounts (demo database only)

| Role | Email | Password |
|---|---|---|
| Student | `student@demo.cadenro.test` | `demo-student-2026` |
| Second student | `student2@demo.cadenro.test` | `demo-student-2026` |
| Vendor owner | `owner@demo.cadenro.test` | `demo-vendor-2026` |
| Kitchen staff | `kitchen@demo.cadenro.test` | `demo-vendor-2026` |
| Pickup staff | `pickup@demo.cadenro.test` | `demo-vendor-2026` |
| Platform admin | `admin@demo.cadenro.test` | `demo-admin-2026` |

The same list is shown on the sign-in page under "Try a test account" while the app runs in demo mode. These accounts never exist in a pilot database because the seed refuses to run there.

## Seeded scenario

Vendor **Riverside Rice Corner** (sample), 15-minute pickup windows 11:30–14:30 WAT, two stations. For the next feasible service day: 24 paid portions of "Jollof rice & chicken" across seven orders in the 12:15 window (the TRD 24-portion planner fixture), one mixed order at 13:00, one order already marked ready, one unpaid live hold, and five orders that were paid, cooked, collected with their pickup code and then reviewed (three at Riverside, two at Sunrise Amala Spot; reviews exist only on these two invented kitchens). Nine more sample kitchens fill the marketplace, each with its own owner account (password `demo-vendor-2026`) and no orders. Sunrise Amala Spot is invented. The other eight carry the names of Ile-Ife restaurants the owner chose for the hackathon presentation. None of those eight has joined Cadenro, and their menus and prices are invented samples:

| Kitchen | Owner account | Sample menu | Pickup windows (WAT) |
|---|---|---|---|
| Sunrise Amala Spot | `owner2@demo.cadenro.test` | Amala, ewedu, gbegiri, zobo | 11:30–14:30 |
| Orente Grills | `owner3@demo.cadenro.test` | Grilled fish, peppered chicken, suya | 12:00–16:00 |
| Quick Pasta | `owner4@demo.cadenro.test` | Spaghetti and chicken only | 11:30–15:00 |
| Kingsfoodies | `owner5@demo.cadenro.test` | Ofada, white rice and stew, dodo | 11:30–14:30 |
| Quickbite | `owner6@demo.cadenro.test` | Small chops pack, party tray | 12:00–17:00 |
| Country Kitchen | `owner7@demo.cadenro.test` | Pounded yam, eba, ewa agoyin | 11:30–15:00 |
| Foodhut | `owner8@demo.cadenro.test` | Shawarma, Chapman | 13:00–18:00 |
| Captain Cook | `owner9@demo.cadenro.test` | Chicken and chips, turkey and fried yam | 12:00–17:00 |
| Cushy Cuisine | `owner10@demo.cadenro.test` | Asun rice, native rice, zobo | 11:30–15:00 |

## Walkthrough (two browsers or one normal + one private window)

1. **Landing page** `/`: availability strip, hero with the vendor's real seeded figures, planner playground (`#planner`); move the sliders to show exact infeasibility.
2. **Student** signs in (`student2@…`), opens Marketplace → Riverside Rice Corner, adds a meal, opens the cart, picks a window, **Reserve for 10 minutes**. Point out the countdown and that nothing is charged yet.
3. **Pay**: the checkout page shows the server-quoted total and the "Mock payments" badge. "Pay" opens the **simulated provider page** (banner says it is not real). Click *Simulate successful payment*.
4. Back on the order page the state is **Checking payment** for a moment, then **Paid, awaiting preparation**: the server verified with the provider; the redirect did not.
5. **Vendor owner** (`owner@…`) opens `/vendor`: paid portions vs unpaid holds, next deadlines, window fill. When today has no service day the overview, orders and kitchen board open on the next scheduled one and say so. `/vendor/planner` shows the batches with latest start times; approve the plan. Change paid demand (another student order) and show the approval going **stale**.
6. **Kitchen** (`kitchen@…`) opens `/vendor/kitchen`: *Start preparing*, then *Mark ready*. The student's page updates and an alert arrives with the **pickup code** (QR + manual code).
7. **Pickup staff** (`pickup@…`) opens `/vendor/pickup`: scan the QR (or type the manual code), see the preview, **Confirm handover**. Scan again: **Already collected**. Both sides show *Collected*.
8. **Ledger**: `/vendor/transactions` shows the verified payment and the CSV export; `/admin` shows health counters and `/admin/audit` the actions just taken.

## Failure fixtures

From the simulated provider page, under *Failure fixtures*:

- **Pay the wrong amount** → the money is recorded as *unmatched*, the order stays unpaid, an **Amount mismatch** case opens in `/admin/cases`.
- **Pay a different merchant** → the attempt is **quarantined** and a *Merchant unconfirmed* case opens; nothing is allocated.
- **Leave pending and return** → the order shows *Checking payment* and the poller keeps re-checking with backoff.
- Late payment into a full window, provider outage and lost-response handling are exercised by the integration tests (`tests/integration/payments.test.ts`), which are faster to show than to stage by hand.

## Reset

`npm run demo:reset` (CLI) or **Admin → Jobs & demo data → Reset demo data** (type `RESET`). Both refuse to run unless `DATA_MODE=demo` with a non-live payment mode, and while any kitchen is not marked as sample data. They clear kitchens, menus, orders, payments and their history, then re-seed; accounts, sessions and platform roles are kept, and the sample accounts get their documented passwords back.
