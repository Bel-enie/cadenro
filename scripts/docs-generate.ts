/**
 * npm run docs:generate: writes PROJECT.md, llms.txt, the focused documents in docs/ and the README claims table
 * from PROJECT_MANIFEST.json. With --check it writes nothing and exits 1 if any of them is out of date.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { manifest } from "../src/lib/project/manifest";
import { renderAll, renderReadme } from "../src/lib/project/render";

const root = join(__dirname, "..");
const check = process.argv.includes("--check");
const lf = (s: string) => s.replace(/\r\n/g, "\n");
const read = (path: string) => {
  try {
    return lf(readFileSync(join(root, path), "utf8"));
  } catch {
    return null;
  }
};

const readme = read("README.md");
if (readme === null) throw new Error("README.md is missing");
const outputs = [...renderAll(manifest), { path: "README.md", content: renderReadme(manifest, readme) }];

const stale = outputs.filter((o) => read(o.path) !== o.content);
if (check) {
  for (const o of stale) console.log(`out of date: ${o.path}`);
  console.log(stale.length ? "Run npm run docs:generate." : `All ${outputs.length} generated files match PROJECT_MANIFEST.json.`);
  process.exitCode = stale.length ? 1 : 0;
} else {
  for (const o of stale) writeFileSync(join(root, o.path), o.content, "utf8");
  console.log(stale.length ? `Wrote ${stale.map((o) => o.path).join(", ")}.` : "Nothing to write: every generated file is current.");
}
