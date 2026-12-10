# Deploying Cadenro to Vercel (demo mode)

This deploys the **demo** build: fictional seeded kitchens, simulated payments, every surface labelled. It is not a pilot and moves no money. Nothing in this guide requires a Novac account.

## What the repo already provides

- `vercel.json`: build command `npm run deploy:prepare && npm run build` and a daily cron hitting `/api/v1/jobs/run`.
- `scripts/prepare-deploy.ts`: applies migrations, then seeds the demo tenant once if `DATA_MODE=demo`.
- Config fallbacks: `POSTGRES_URL` is accepted when `DATABASE_URL` is absent; `APP_URL` and `APP_ENV=production` are derived from Vercel's own variables when not set.
- Opportunistic job runner: hold expiry, payment polling and notification dispatch also run from hot read paths (order polling, notifications, kitchen queue, workspace loads), throttled to once per 20 s per instance. Correctness never depends on timing; this keeps the demo responsive without a resident process.

## Steps (about ten minutes, done once)

1. **Import the repository.** At vercel.com/new choose `Bel-enie/cadenro`. Framework preset: Next.js. Leave build settings alone; `vercel.json` sets the build command.
2. **Add a PostgreSQL database.** In the project, open Storage and create a Postgres database through a marketplace provider such as Neon. Connect it to the project; it injects `DATABASE_URL` or `POSTGRES_URL` (both are accepted). Use the pooled connection string if the provider offers one.
3. **Set environment variables** (Settings → Environment Variables, all environments):

   | Name | Value |
   |---|---|
   | `DATA_MODE` | `demo` |
   | `PAYMENT_MODE` | `mock` |
   | `PICKUP_SIGNING_SECRET` | 64 random hex characters |
   | `JOB_AUTH_SECRET` | 64 random hex characters, different from the one above |
   | `CRON_SECRET` | 64 random hex characters (Vercel sends it to the cron route) |
   | `HOLD_TTL_SECONDS` | `600` |
   | `PLATFORM_FEE_KOBO` | `0` |

   Generate each secret locally:

   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   `APP_URL` and `APP_ENV` can be left unset; they are derived. Set `APP_URL` explicitly only when using a custom domain.

4. **Deploy.** The first build applies the two migrations and seeds the demo kitchens. Watch the build log for `Seeded demo tenant` or `Demo data already present`.
5. **Check.** Open the deployment URL: the landing page should list kitchens taking pre-orders, and `/auth/sign-in` should show the demo accounts. Sign in as the student and the owner in two browsers and run the script in `demo.md`.

## After the first deploy

- Every push to `main` redeploys; migrations run automatically.
- The seeded service day is the date of the first deploy. To roll the demo forward, sign in as `admin@demo.cadenro.test`, open Admin → System and run the demo reset (type `RESET`). It refuses to run outside demo mode.
- Hobby-plan crons run at most once a day. The opportunistic runner covers the demo; for a pilot, upgrade the cron to every minute or point an external scheduler at `/api/v1/jobs/run` with `Authorization: Bearer <JOB_AUTH_SECRET>`.

## Not covered

No custom domain, no analytics, no real payments. A pilot deployment needs `DATA_MODE=pilot`, a real provider adapter (blocked, see `novac-contract.md`), merchant terms and a monitored support inbox.
