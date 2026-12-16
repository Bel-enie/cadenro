/**
 * npm run judge: the claims in PROJECT_MANIFEST.json (and so in README.md), checked in one run, offline, with no
 * credential.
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
import { manifest } from "../src/lib/project/manifest";

type Assertion = { title: string; fullName?: string; status: string; failureMessages?: string[] };
type FileResult = { name: string; assertionResults: Assertion[] };

interface Claim {
  claim: string;
  /** Which tests prove it: a test file (path from the repository root) and a pattern on the test's title. */
  tests: Array<{ file: string; title: RegExp }>;
  /** The fewest matching tests that must have run. */
  min: number;
}

// The claims and their tests live in PROJECT_MANIFEST.json, the same list the README, PROJECT.md and
// docs/TECHNICAL_EVIDENCE.md print, so a claim cannot be documented one way and checked another.
const CLAIMS: Claim[] = manifest.evidence.claims.map((c) => ({
  claim: c.claim,
  tests: c.tests.map((t) => ({ file: t.file, title: new RegExp(t.title) })),
  min: c.min,
}));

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
/** The test's title and the first line of its error, so a failed run (for example in CI) says why. */
const failure = (a: Assertion) => {
  const why = (a.failureMessages?.[0] ?? "").split("\n")[0]!.trim();
  return why ? `${a.title}: ${why.slice(0, 240)}` : a.title;
};
results.push({
  name: `All tests: ${passed} of ${all.length} passed, on a real PostgreSQL for the integration suite`,
  ok: failed.length === 0 && all.length > 0,
  detail: `${((Date.now() - started) / 1000).toFixed(0)}s${failed.length ? `\n  failed: ${failed.map(failure).join("\n  failed: ")}` : ""}`,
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
  const where = [...new Set(c.tests.map((t) => t.file.split("/").pop()))].join(", ");
  const why = matched.length < c.min ? `; expected at least ${c.min}, found ${matched.length}` : bad.length ? `; not passing: ${bad.map((b) => b.title).join(" | ")}` : "";
  results.push({ name: c.claim, ok, detail: `${matched.length} test${matched.length === 1 ? "" : "s"} in ${where}${why}` });
  print(results.at(-1)!);
}

const failedGates = results.filter((r) => !r.ok).length;
console.log(failedGates === 0 ? `\nAll ${results.length} gates passed.` : `\n${failedGates} of ${results.length} gates failed.`);
process.exit(failedGates === 0 ? 0 : 1);
