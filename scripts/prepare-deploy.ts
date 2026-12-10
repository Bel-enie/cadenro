/**
 * Runs before `next build` on a host (see vercel.json): applies pending migrations and, in demo mode only,
 * seeds the labelled demo tenant if it is not there yet. Safe to run on every deploy.
 */
import { withPlatformDefaults } from "../src/lib/config";
import { closePool } from "../src/lib/db";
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
    console.log(`DATA_MODE is ${env.DATA_MODE}: skipping demo seed.`);
    return;
  }
  const { seedDemo } = await import("../src/modules/demo/seed");
  try {
    const s = await seedDemo(console.log);
    console.log(`Seeded demo tenant: ${s.vendorSlugs.join(", ")} (${s.paidOrders} paid orders).`);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Demo data already present")) {
      console.log("Demo data already present; leaving it as is.");
      return;
    }
    throw err;
  }
}

main(url)
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => closePool());
