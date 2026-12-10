import { runJobsOnce } from "../src/modules/jobs";
import { closePool } from "../src/lib/db";

/** Runs one pass of the background jobs (hold expiry, payment polling, outbox dispatch, no-show flags). */
runJobsOnce()
  .then((s) => console.log(JSON.stringify(s)))
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => closePool());
