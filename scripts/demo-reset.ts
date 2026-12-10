import { resetDemo } from "../src/modules/demo/seed";
import { closePool } from "../src/lib/db";

resetDemo(console.log)
  .then((s) => console.log(`Demo reset complete for ${s.serviceDate} (${s.paidOrders} paid orders).`))
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => closePool());
