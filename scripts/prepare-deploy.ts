/**
 * Runs before `next build` on a host (see vercel.json): applies pending migrations and, in demo (sample)
 * mode only, makes sure the sample tenant is loaded at the current fixture version and payment configuration. Safe to run on every
 * deploy: an up-to-date tenant is left alone; a missing one is seeded; an older one is rebuilt, which is
 * the same wipe-and-reseed the admin "demo reset" performs and only ever runs in demo mode.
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

async function main(databaseUrl: string) {
  const applied = await migrate(databaseUrl);
  console.log(applied.length ? `Applied ${applied.length} migration(s).` : "Database schema already up to date.");
  if (env.DATA_MODE !== "demo") {
    console.log(`DATA_MODE is ${env.DATA_MODE}: skipping the sample seed.`);
    return;
  }
  const { seedDemo, resetDemo, sampleSeedKey } = await import("../src/modules/demo/seed");
  const wanted = sampleSeedKey();
  const vendors = await one<{ n: string }>("select count(*)::text as n from vendors");
  if (Number(vendors?.n ?? 0) === 0) {
    const s = await seedDemo(console.log);
    console.log(`Seeded sample tenant ${wanted}: ${s.vendorSlugs.join(", ")} (${s.paidOrders} paid orders).`);
    return;
  }
  const loaded = await one<{ value: string }>("select value from app_meta where key = 'demo_seed_version'");
  if (loaded?.value === wanted) {
    console.log(`Sample tenant ${wanted} already loaded; leaving it as is.`);
    return;
  }
  console.log(`Sample tenant is ${loaded?.value ?? "unknown"}, configuration wants ${wanted} (fixture version and payment mode): rebuilding the sample tenant.`);
  const s = await resetDemo(console.log);
  console.log(`Rebuilt sample tenant ${wanted}: ${s.vendorSlugs.join(", ")} (${s.paidOrders} paid orders).`);
}

main(url)
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => closePool());
