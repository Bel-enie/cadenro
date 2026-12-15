/**
 * The documentation layer must match the code: PROJECT_MANIFEST.json is valid, everything it points to exists, its
 * claims are still backed by tests with matching titles, the documents built from it are current, and the
 * repository's Markdown links resolve. npm run docs:check runs this file alone.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { describe, expect, it } from "vitest";
import raw from "../../PROJECT_MANIFEST.json";
import { ManifestSchema, manifest as m } from "@/lib/project/manifest";
import { README_CLAIMS_END, README_CLAIMS_START, renderAll, renderReadme } from "@/lib/project/render";

const root = join(__dirname, "..", "..");
const lf = (s: string) => s.replace(/\r\n/g, "\n");
const read = (path: string) => lf(readFileSync(join(root, path), "utf8"));

/** Every repository path the manifest names. */
function manifestPaths(): string[] {
  const paths = new Set<string>();
  const add = (list: readonly string[]) => list.forEach((p) => paths.add(p));
  add(m.solution.howVerifiedPaymentsDriveTheKitchen.flatMap((x) => x.files));
  add(m.solution.innovation.flatMap((x) => x.files));
  add(m.capabilities.flatMap((x) => x.files));
  add(m.planner.files);
  add(m.evidence.claims.flatMap((c) => [...c.files, ...c.tests.map((t) => t.file)]));
  add(m.evidence.liveEvidence.files);
  add(m.hackathon.criteria.flatMap((c) => c.files));
  add(m.references.documents.map((d) => d.path));
  add(m.engineering.decisions.map((d) => d.source));
  add([m.payments.evidenceDocument, m.lastVerified.judgeRun.source, m.lastVerified.hostedRun.source]);
  return [...paths].sort();
}

/** The titles of the it("…") calls in a test file, read from its source. */
function testTitles(file: string): string[] {
  const src = read(file);
  return [...src.matchAll(/\bit(?:\.\w+)?\(\s*"((?:[^"\\]|\\.)*)"/g)].map((x) => JSON.parse(`"${x[1]}"`) as string);
}

/** Markdown files in the repository that people are pointed to. */
function markdownFiles(): string[] {
  const top = ["README.md", "PROJECT.md", "ARCHITECTURE.md", "JUDGE.md", "AGENTS.md"].filter((f) => existsSync(join(root, f)));
  const docs = readdirSync(join(root, "docs"))
    .filter((f) => f.endsWith(".md"))
    .map((f) => `docs/${f}`);
  return [...top, ...docs];
}

describe("project manifest", () => {
  it("matches its schema, with no unknown fields", () => {
    const parsed = ManifestSchema.safeParse(raw);
    expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
  });

  it("names only files and folders that exist", () => {
    const missing = manifestPaths().filter((p) => !existsSync(join(root, p)));
    expect(missing).toEqual([]);
  });

  it("backs every claim with enough tests whose titles still match", () => {
    const short: string[] = [];
    for (const c of m.evidence.claims) {
      const matched = c.tests.flatMap((t) => testTitles(t.file).filter((title) => new RegExp(t.title).test(title)));
      if (matched.length < c.min) short.push(`${c.id}: expected at least ${c.min}, found ${matched.length}`);
    }
    expect(short).toEqual([]);
  });

  it("weights the judging criteria to 100% and cites only claims that exist", () => {
    expect(m.hackathon.criteria.reduce((sum, c) => sum + c.weight, 0)).toBe(100);
    const ids = new Set(m.evidence.claims.map((c) => c.id));
    expect(ids.size).toBe(m.evidence.claims.length);
    expect(m.hackathon.criteria.flatMap((c) => c.claims).filter((id) => !ids.has(id))).toEqual([]);
  });

  it("contains no secret, credential or private payment reference", () => {
    const patterns = [
      /nc_(?:test|live)(?:pk|sk)_[A-Za-z0-9]{6,}/,
      /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
      /postgres(?:ql)?:\/\/[^\s:/@]+:[^\s@]+@/,
      /\b(?:api[_-]?key|secret|password)\s*[:=]\s*["']?[A-Za-z0-9_\-]{12,}/i,
    ];
    const texts = [JSON.stringify(raw), ...renderAll(m).map((o) => o.content)];
    expect(texts.flatMap((t) => patterns.filter((p) => p.test(t)).map(String))).toEqual([]);
  });

  it("never describes the planner as machine learning or AI", () => {
    const overclaim = /AI[- ]powered|powered by AI|neural network|deep learning|trained (?:on|model)|learns from|predicts? demand/i;
    const texts = [JSON.stringify(raw), ...renderAll(m).map((o) => o.content)];
    expect(texts.filter((t) => overclaim.test(t)).map((t) => t.match(overclaim)?.[0])).toEqual([]);
  });
});

describe("documents built from the manifest", () => {
  it("are up to date (run npm run docs:generate after editing PROJECT_MANIFEST.json)", () => {
    const stale = renderAll(m)
      .filter((o) => !existsSync(join(root, o.path)) || read(o.path) !== o.content)
      .map((o) => o.path);
    const readme = read("README.md");
    if (renderReadme(m, readme) !== readme) stale.push("README.md");
    expect(stale).toEqual([]);
  });

  it("keep the README claims table between its markers", () => {
    const readme = read("README.md");
    expect(readme.indexOf(README_CLAIMS_START)).toBeGreaterThan(-1);
    expect(readme.indexOf(README_CLAIMS_END)).toBeGreaterThan(readme.indexOf(README_CLAIMS_START));
  });

  it("link only to repository files that exist", () => {
    const broken: string[] = [];
    for (const file of markdownFiles()) {
      const text = read(file).replace(/```[\s\S]*?```/g, "");
      for (const [, href] of text.matchAll(/\]\(([^)\s]+(?:\([^)\s]*\)[^)\s]*)*)\)/g)) {
        if (!href || /^(?:[a-z]+:|#|\/)/i.test(href)) continue;
        const target = posix.normalize(posix.join(dirname(file).replace(/\\/g, "/"), decodeURIComponent(href.split("#")[0] ?? "")));
        if (!existsSync(join(root, target))) broken.push(`${file} → ${href}`);
      }
    }
    expect(broken).toEqual([]);
  });
});
