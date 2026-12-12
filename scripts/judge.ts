/**
 * npm run judge: the claims in README.md, checked in one run, offline, with no credential.
 *
 * Runs the typecheck and lint, then every unit and integration test once (integration tests start their own
 * disposable PostgreSQL), and groups the results by claim. A claim prints ✓ only when every test it names ran
 * and passed, and at least as many ran as the claim expects, so a renamed or deleted test fails its claim
 * instead of passing it silently. Exit code 0 only if every gate passed.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Assertion = { title: string; fullName?: string; status: string };
type FileResult = { name: string; assertionResults: Assertion[] };

interface Claim {
  claim: string;
  /** Which tests prove it: a test file and a pattern on the test's title. */
  tests: Array<{ file: string; title: RegExp }>;
  /** The fewest matching tests that must have run. */
  min: number;
}

const CLAIMS: Claim[] = [
  {
    claim: "Nothing is oversold: two students racing for the last portion or pickup place, exactly one gets it",
    tests: [
      { file: "reservations.test.ts", title: /^T0[345]:/ },
      { file: "schema.test.ts", title: /portion budget|counters below zero/ },
    ],
    min: 5,
  },
  {
    claim: "The server sets every price; a changed menu is re-quoted, never charged silently",
    tests: [
      { file: "reservations.test.ts", title: /^T07:|stale menu version/ },
      { file: "catalog.test.ts", title: /editing price bumps the version/ },
      { file: "cart-reconcile.test.ts", title: /changed price is never applied silently/ },
    ],
    min: 4,
  },
  {
    claim: "An order turns paid only after Cadenro asks the payment provider itself",
    tests: [
      { file: "payments.test.ts", title: /never marks paid without provider success|^T10\/T11:/ },
      { file: "novac.test.ts", title: /stays unpaid while Novac says pending|forged 'successful' webhook|documented address triggers verification/ },
      { file: "milestones.test.ts", title: /never shows payment confirmed before the server verified it/ },
    ],
    min: 6,
  },
  {
    claim: "Wrong money is never posted silently: wrong amount, wrong merchant, foreign or reversed payments open a case",
    tests: [
      { file: "payments.test.ts", title: /^T12:|^T12b:|^T17:/ },
      { file: "novac.test.ts", title: /lacks our nonce|live-domain success|amount mismatch|reversal reported after verification|never issued/ },
    ],
    min: 8,
  },
  {
    claim: "A lost provider response or a checkout pressed in several tabs at once never leads to a second charge",
    tests: [
      { file: "payments.test.ts", title: /^T13:|^T13b:/ },
      { file: "novac.test.ts", title: /lost create response/ },
    ],
    min: 3,
  },
  {
    claim: "A paid order is never dropped: late payments, expiry races, stale failures and outages keep it paid",
    tests: [{ file: "payments.test.ts", title: /^T14a:|^T14b:|^T15:|^T16:|^T33:/ }],
    min: 5,
  },
  {
    claim: "The kitchen can only cook paid orders, and only in order: preparing, then ready",
    tests: [
      { file: "fulfilment.test.ts", title: /^T18:/ },
      { file: "schema.test.ts", title: /preparing without verified payment/ },
    ],
    min: 2,
  },
  {
    claim: "A pickup code works once, only at the right kitchen, and cannot be guessed or replayed",
    tests: [{ file: "fulfilment.test.ts", title: /^T19:|^T20:|^T21:|^T38:/ }],
    min: 4,
  },
  {
    claim: "One kitchen's staff cannot read or change another kitchen's menu, windows or orders",
    tests: [
      { file: "catalog.test.ts", title: /another vendor|vendor A cannot touch vendor B|non-managers are refused/ },
      { file: "fulfilment.test.ts", title: /^T19:/ },
    ],
    min: 4,
  },
  {
    claim: "The cooking plan is deterministic and states the exact shortfall instead of hiding it",
    tests: [{ file: "planner.test.ts", title: /./ }],
    min: 12,
  },
  {
    claim: "An event booking counts only after its payment is verified, and only the latest quotation can be accepted",
    tests: [{ file: "events.test.ts", title: /./ }],
    min: 10,
  },
  {
    claim: "Sample data refreshes for the coming days without deleting or changing any order",
    tests: [{ file: "demo-refresh.test.ts", title: /./ }],
    min: 3,
  },
  {
    claim: "Only a student who collected an order can review it, once",
    tests: [{ file: "reviews.test.ts", title: /./ }],
    min: 2,
  },
  {
    claim: "A wrong configuration refuses to start: no simulated payments with real data, no live money without opt-in",
    tests: [{ file: "config.test.ts", title: /./ }],
    min: 11,
  },
  {
    claim: "Kitchen notifications are delivered once, even when a handler crashes and retries",
    tests: [
      { file: "fulfilment.test.ts", title: /^T30:/ },
      { file: "vendor-notifications.test.ts", title: /./ },
    ],
    min: 2,
  },
  {
    claim: "The audit log is append-only",
    tests: [{ file: "schema.test.ts", title: /audit logs append-only/ }],
    min: 1,
  },
];

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const results: Array<{ name: string; ok: boolean; detail: string }> = [];

function gate(name: string, cmd: string, args: string[]) {
  const started = Date.now();
  const run = spawnSync(cmd, args, { encoding: "utf8", shell: process.platform === "win32" });
  const ok = run.status === 0;
  const seconds = ((Date.now() - started) / 1000).toFixed(0);
  const tail = ok ? "" : `\n${(run.stdout + run.stderr).trim().split("\n").slice(-12).join("\n")}`;
  results.push({ name, ok, detail: `${seconds}s${tail}` });
  print(results.at(-1)!);
}

function print(r: { name: string; ok: boolean; detail: string }) {
  console.log(`${r.ok ? "✓" : "✕"} ${r.name}  (${r.detail})`);
}

console.log("Cadenro judge: every gate runs here, now. ✓ means it passed on this run.\n");
gate("Typecheck: tsc --noEmit", npx, ["tsc", "--noEmit"]);
gate("Lint: eslint", npx, ["eslint", "."]);

const dir = mkdtempSync(join(tmpdir(), "cadenro-judge-"));
const out = join(dir, "vitest.json");
const started = Date.now();
const vitest = spawnSync(npx, ["vitest", "run", "--reporter=json", `--outputFile=${out}`], {
  encoding: "utf8",
  shell: process.platform === "win32",
});
let files: FileResult[] = [];
try {
  files = (JSON.parse(readFileSync(out, "utf8")) as { testResults: FileResult[] }).testResults;
} catch {
  console.log(`✕ Tests did not produce a report (exit ${vitest.status}).\n${(vitest.stdout + vitest.stderr).trim().split("\n").slice(-20).join("\n")}`);
  process.exit(1);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
const all = files.flatMap((f) => f.assertionResults.map((a) => ({ file: f.name.replace(/\\/g, "/"), ...a })));
const passed = all.filter((a) => a.status === "passed").length;
const failed = all.filter((a) => a.status === "failed");
results.push({
  name: `All tests: ${passed} of ${all.length} passed, on a real PostgreSQL for the integration suite`,
  ok: failed.length === 0 && all.length > 0,
  detail: `${((Date.now() - started) / 1000).toFixed(0)}s${failed.length ? `\n  failed: ${failed.map((f) => f.title).join("\n  failed: ")}` : ""}`,
});
print(results.at(-1)!);
if (all.length === 0 || vitest.status !== 0) {
  // Say why, for example a test database that could not start.
  console.log((vitest.stderr || vitest.stdout).trim().split("\n").slice(-15).map((l) => `  ${l}`).join("\n"));
}

console.log("\nClaims, each held to the tests that prove it:\n");
for (const c of CLAIMS) {
  const matched = all.filter((a) => c.tests.some((t) => a.file.endsWith(`/${t.file}`) && t.title.test(a.title)));
  const bad = matched.filter((a) => a.status !== "passed");
  const ok = matched.length >= c.min && bad.length === 0;
  const where = [...new Set(c.tests.map((t) => t.file))].join(", ");
  const why = matched.length < c.min ? `; expected at least ${c.min}, found ${matched.length}` : bad.length ? `; not passing: ${bad.map((b) => b.title).join(" | ")}` : "";
  results.push({ name: c.claim, ok, detail: `${matched.length} test${matched.length === 1 ? "" : "s"} in ${where}${why}` });
  print(results.at(-1)!);
}

const failedGates = results.filter((r) => !r.ok).length;
console.log(failedGates === 0 ? `\nAll ${results.length} gates passed.` : `\n${failedGates} of ${results.length} gates failed.`);
process.exit(failedGates === 0 ? 0 : 1);
