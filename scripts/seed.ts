import { seedDemo } from "../src/modules/demo/seed";
import { closePool } from "../src/lib/db";

seedDemo(console.log)
  .then((s) => {
    console.log(`Vendors: ${s.vendorSlugs.join(", ")}`);
    console.log("Sample accounts (sample database only; see docs/DEMO_GUIDE.md):");
    for (const [k, a] of Object.entries(s.accounts)) console.log(`  ${k.padEnd(9)} ${a.email}  /  ${a.password}`);
  })
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => closePool());
