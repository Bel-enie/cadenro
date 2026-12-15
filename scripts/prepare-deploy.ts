/**
 * Runs before `next build` on a host (see vercel.json): applies pending migrations and, in demo (sample)
 * mode only, makes sure the sample tenant is loaded at the current fixture version and payment configuration. Safe to run on every
 * deploy: an up-to-date tenant is left alone; a missing one is seeded; an older one is rebuilt, which is
 * the same reset the admin "demo reset" performs and only ever runs in demo mode. A rebuild clears sample
 * kitchens, orders and payments but keeps every account and sign-in, and it is skipped (with a warning, the
 * build still succeeds) if any kitchen is not marked as sample data. An up-to-date tenant is only topped up: missing
 * pickup days and the planner fixture for the coming days are added, and no order is deleted or changed.
 */
import { withPlatformDefaults } from "../src/lib/config";
import { closePool, one } from "../src/lib/db";
import { migrate } from "../src/lib/migrate";

const env = withPlatformDefaults(process.env);
const url = env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL (or POSTGRES_URL) is not set; cannot prepare the database. Connect a Postgres database to the project.");
  process.exit(1);
}

/** Non-destructive: adds the coming days' pickup times and planner fixture if they are missing (modules/demo/refresh). */
async function topUp() {
  const { refreshSampleData } = await import("../src/modules/demo/refresh");
  try {
    const r = await refreshSampleData(new Date(), console.log);
    console.log(`Sample data top-up for ${r.fixtureDate}: ${r.reason}.`);
  } catch (err) {
    console.warn(`WARNING: sample data top-up failed (${err instanceof Error ? err.message : err}); the build continues and the daily job retries.`);
  }
}

async function main(databaseUrl: string) {
  const applied = await migrate(databaseUrl);
  console.log(applied.length ? `Applied ${applied.length} migration(s).` : "Database schema already up to date.");
  if (process.env.GRANT_ADMIN_EMAILS) {
    // Counts only: the emails themselves never reach the build log.
    const { grantAdminsFromSetting } = await import("../src/modules/support/staff-grants");
    const g = await grantAdminsFromSetting(process.env.GRANT_ADMIN_EMAILS);
    console.log(`Team admin grants: ${g.granted} granted, ${g.already} already admin, ${g.notFound} with no Google sign-in yet, ${g.refused} refused.`);
  }
  if (env.DATA_MODE !== "demo") {
    console.log(`DATA_MODE is ${env.DATA_MODE}: skipping the sample seed.`);
    return;
  }
  const { seedDemo, resetDemo, sampleSeedKey, nonSampleVendorCount } = await import("../src/modules/demo/seed");
  const wanted = sampleSeedKey();
  const vendors = await one<{ n: string }>("select count(*)::text as n from vendors");
  if (Number(vendors?.n ?? 0) === 0) {
    const s = await seedDemo(console.log);
    console.log(`Seeded sample tenant ${wanted}: ${s.vendorSlugs.join(", ")} (${s.paidOrders} paid orders).`);
    return;
  }
  const loaded = await one<{ value: string }>("select value from app_meta where key = 'demo_seed_version'");
  if (loaded?.value === wanted) {
    console.log(`Sample tenant ${wanted} already loaded; leaving its orders as they are.`);
    await topUp();
    return;
  }
  const real = await nonSampleVendorCount();
  if (real > 0) {
    console.warn(`WARNING: sample tenant is ${loaded?.value ?? "unknown"} but configuration wants ${wanted}. Not rebuilding: ${real} kitchen(s) are not marked as sample data and a rebuild would erase them.`);
    return;
  }
  console.log(`Sample tenant is ${loaded?.value ?? "unknown"}, configuration wants ${wanted} (fixture version and payment mode): rebuilding the sample tenant, keeping accounts.`);
  const s = await resetDemo(console.log);
  console.log(`Rebuilt sample tenant ${wanted}: ${s.vendorSlugs.join(", ")} (${s.paidOrders} paid orders).`);
}

main(url)
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => closePool());
