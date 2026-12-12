/**
 * Adds what the sample tenant is missing for the coming days (pickup times and the planner fixture) without
 * deleting or changing any existing order. Refuses outside a sample environment. See src/modules/demo/refresh.ts.
 */
import { closePool } from "../src/lib/db";
import { refreshSampleData } from "../src/modules/demo/refresh";

refreshSampleData(new Date(), console.log)
  .then((r) => console.log(`Sample data refresh for ${r.fixtureDate}: ${r.reason} (${r.daysAdded} day(s) added, ${r.fixtureOrders} fixture order(s)).`))
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => closePool());
