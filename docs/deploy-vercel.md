# Deploying Cadenro to Vercel (demo mode)

This deploys the **demo** build: fictional seeded kitchens, simulated payments, every surface labelled. It is not a pilot and moves no money. Nothing here requires a Novac account.

## The short version

A demo deployment needs exactly one thing from Vercel: a connected Postgres database. Everything else is derived.

1. Import `Bel-enie/cadenro` at vercel.com/new (or connect the repository to an existing project under Settings → Git).
2. In the project, open **Storage** → Create Database → **Neon** (Serverless Postgres). Free plan, any region, Managed Better Auth and Realtime off. Connect it to the project for Production and Preview.
3. Push to `main`, or open the latest deployment and choose Redeploy.

The build applies the migrations, seeds the labelled demo tenant once, and the site appears at the project's `.vercel.app` address. Demo accounts are listed on the sign-in page.

## What is derived when not set

| Variable | Default on a host |
|---|---|
| `DATABASE_URL` | `POSTGRES_URL` from the Neon integration |
| `APP_ENV` | `production` on Vercel |
| `APP_URL` | the Vercel production or preview URL |
| `DATA_MODE` | `demo` |
| `PAYMENT_MODE` | `mock` |
| `PICKUP_SIGNING_SECRET`, `JOB_AUTH_SECRET` | derived from the database URL, demo mode only |

The derivation is HMAC-SHA256 keyed by the database URL, which already contains the database password; anyone who has it has the database anyway. Pilot mode refuses to boot without explicit, distinct secrets, and `DATA_MODE=pilot` itself must be explicit, so a forgotten variable can only ever land on the simulated side.

## Optional variables

Set these under Environment Variables when you want them:

| Name | Why |
|---|---|
| `CRON_SECRET` | Vercel Cron sends it as the bearer token to `/api/v1/jobs/run` (at least 32 characters). Without it the daily cron is rejected and only the in-request job runner keeps things moving, which is enough for a demo. |
| `PICKUP_SIGNING_SECRET`, `JOB_AUTH_SECRET` | Explicit values instead of derived ones. |
| `APP_URL` | Only for a custom domain. |

## What the repo provides

- `vercel.json`: build command `npm run deploy:prepare && npm run build`, daily cron.
- `scripts/prepare-deploy.ts`: migrations, then the idempotent demo seed when `DATA_MODE` is demo.
- `maybeRunJobs()`: hold expiry, payment polling and notification dispatch also run from hot read paths, throttled per instance, so the demo stays responsive without a resident process.

## After the first deploy

- Every push to `main` redeploys; migrations run automatically.
- The seeded service day is the next day with usable windows at seed time. To roll the demo forward, sign in as `admin@demo.cadenro.test`, open Admin → System and run the demo reset (type `RESET`). It refuses to run outside demo mode.
- Hobby-plan crons run at most once a day. For a pilot, use a tighter schedule or an external scheduler with `Authorization: Bearer <JOB_AUTH_SECRET>`.

## Not covered

No custom domain, no analytics, no real payments. A pilot deployment needs `DATA_MODE=pilot`, explicit secrets, a real provider adapter (blocked, see `novac-contract.md`), merchant terms and a monitored support inbox.
