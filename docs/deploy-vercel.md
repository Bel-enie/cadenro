# Deploying Cadenro to Vercel (demo mode)

This deploys the **demo** build: fictional seeded kitchens, simulated payments, every surface labelled. It is not a pilot and moves no money. Nothing here requires a Novac account.

## The short version

A demo deployment needs exactly one thing from Vercel: a connected Postgres database. Everything else is derived.

1. Import `Bel-enie/cadenro` at vercel.com/new (or connect the repository to an existing project under Settings → Git).
2. In the project, open **Storage** → Create Database → **Neon** (Serverless Postgres). Free plan, any region, Managed Better Auth and Realtime off. Connect it to the project for Production and Preview.
3. Push to `main`, or open the latest deployment and choose Redeploy.

The build applies the migrations, seeds the labelled demo tenant once, and the site appears at the project's `.vercel.app` addresses. Demo accounts are listed on the sign-in page.

4. Optional but recommended: under Settings → Environment Variables, set `APP_URL` (Production) to the address you will give people, for example `https://cadenro.vercel.app`. Vercel serves every production deployment on several hostnames (the project domain, an automatic `<project>-<hash>.vercel.app` and a team-scoped one); the app treats `APP_URL` as the canonical one, binds cookies and the payment return URL to it, and redirects the other `.vercel.app` hostnames to it. Without it the canonical host is the automatic hostname.

## What is derived when not set

| Variable | Default on a host |
|---|---|
| `DATABASE_URL` | `POSTGRES_URL` from the Neon integration |
| `APP_ENV` | `production` on Vercel |
| `APP_URL` | the Vercel production hostname (`<project>-<hash>.vercel.app`) or the preview URL; set it explicitly to the address you share |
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
| `PAYMENT_MODE`, `NOVAC_PUBLIC_KEY`, `NOVAC_SECRET_KEY` | Novac test mode (set on 11 December 2026 for Production and Preview, keys marked sensitive). Then enter `https://cadenro.vercel.app/api/v1/webhooks/novac` as the test webhook URL in the Novac dashboard (done on 15 December 2026; delivering since). See `NOVAC_INTEGRATION.md`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | "Continue with Google". Create a Web application OAuth client in Google Cloud Console with redirect URI `https://cadenro.vercel.app/api/v1/auth/google/callback`, add both values (secret marked sensitive), redeploy. Admin → System shows whether it is on. Set for Production on 15 December 2026. |
| `GRANT_ADMIN_EMAILS` | Comma-separated emails of the team's own accounts to make ADMIN on the next deploy, so they can read every feedback response and work the case queue. Only an active account that already signed in with Google using that email qualifies; sample addresses are refused. The build log shows counts only. Set for Production on 16 December 2026, marked sensitive. |
| `APP_URL` | The canonical public address (step 4 above), also for a custom domain. Other `.vercel.app` hostnames of the deployment redirect to it; cookie-backed API calls are accepted from any hostname the request itself came in on (`src/lib/api.ts`), so a mismatch degrades to an ugly URL, never to 403s. |

## What the repo provides

- `vercel.json`: build command `npm run deploy:prepare && npm run build`, daily cron.
- `scripts/prepare-deploy.ts`: migrations, then any `GRANT_ADMIN_EMAILS` grants, then (demo mode only) the sample seed. An empty database is seeded; a database whose stored seed version (`app_meta.demo_seed_version`) matches `SEED_VERSION` in `src/modules/demo/seed.ts` is left alone; any other version is rebuilt: sample kitchens, menus, orders and payments are cleared and re-seeded, while accounts, sessions and platform roles are kept, so nobody loses their account or is signed out. The stored key also includes the payment mode, so bumping `SEED_VERSION` or switching payment modes rebuilds the hosted sample tenant once on the next deploy. If any kitchen is not marked as sample data, the rebuild is skipped with a warning and the build continues. The reset refuses pilot mode and live payments.
- `maybeRunJobs()`: hold expiry, payment polling and notification dispatch also run from hot read paths, throttled per instance, so the demo stays responsive without a resident process.

## Deployment record (10 December 2026)

- Project `cadenro` on the owner's Vercel account, Git-connected to `Bel-enie/cadenro`, production branch `main`, Node.js 26.x (Vercel's current default; `engines` allows `>=22`).
- Database: Neon Postgres (free plan, Washington region) attached through Vercel Storage, which injected `DATABASE_URL`, `POSTGRES_URL` and the other Neon variables. No application variables were added by hand; `DATA_MODE`, `PAYMENT_MODE`, `APP_ENV`, `APP_URL` and the two secrets came from the derivations above.
- First build (commit `e7ad2d4`) failed as designed because no database was attached yet: the log ended with `DATABASE_URL (or POSTGRES_URL) is not set`. After Neon was attached, the push of `9f91def` built in 42 s, migrated, seeded the demo tenant and went Ready.
- Hostnames: `https://cadenro.vercel.app` (project domain, follows production) and `https://cadenro-mu.vercel.app` (Vercel's automatic project hostname, same deployment). Both are plain Vercel hostnames; no custom domain, no DNS. The first build was auto-aliased only to the automatic hostname, so the short domain answered `DEPLOYMENT_NOT_FOUND` until it was pointed at the deployment with `vercel alias set`; `vercel domains add cadenro.vercel.app cadenro` then confirmed it is assigned to the project.
- `CRON_SECRET` was added to the production environment with `vercel env add CRON_SECRET production`, piping in a locally generated 32-byte value that was never printed, stored or committed. It applies from the next deployment onward.
- `APP_URL` was set to `https://cadenro.vercel.app` (production) after the first hosted smoke run showed browsers on the short domain getting 403 from cookie-backed API calls: the derived value was the automatic hostname and the CSRF check compared the Origin header against it. The code was fixed as well (`DECISIONS.md`, "First hosted smoke run"), so a later hostname change cannot reintroduce it.
- Checks run against the live URL are tabulated in `test-report.md` ("Production deployment checks").
- The second deployment (`10e1a68`, the same-origin fix) went Ready 23 s after the push and both hostnames moved to it without any manual step, which confirms the domain follows production. `cadenro-mu.vercel.app` now answers 308 to `cadenro.vercel.app`, and the 81-check smoke suite passed against the hosted URL.
- Leftover, since removed: an S3-compatible storage integration installed by mistake before Neon had left eight `AWS_*` variables in the project. The app never read them; they were deleted through the CLI later on 10 December (`vercel env ls` shows none).

## After the first deploy

- Every push to `main` redeploys; migrations run automatically.
- The seeded service day is the next day with usable windows at seed time. To roll the demo forward, sign in as `admin@demo.cadenro.test`, open Admin → System and run the demo reset (type `RESET`). It refuses to run outside demo mode.
- Hobby-plan crons run at most once a day. For a pilot, use a tighter schedule or an external scheduler with `Authorization: Bearer <JOB_AUTH_SECRET>`.

## Not covered

No custom domain, no analytics, no real payments (Novac runs in test mode). A pilot deployment needs `DATA_MODE=pilot`, explicit secrets, live Novac keys with `ENABLE_LIVE_CHECKOUT=true` and the merchant's authorisation, merchant terms and a monitored support inbox.
