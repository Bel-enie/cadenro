/** The public project routes serve the manifest and its renderings, with the right content types. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import raw from "../../PROJECT_MANIFEST.json";
import { renderLlmsFullTxt } from "@/lib/project/render";
import { manifest } from "@/lib/project/manifest";
import { GET as projectJson } from "@/app/project.json/route";
import { GET as llms } from "@/app/llms.txt/route";
import { GET as llmsFull } from "@/app/llms-full.txt/route";

const root = join(__dirname, "..", "..");

describe("public project routes", () => {
  it("/project.json serves the manifest as JSON", async () => {
    const res = projectJson();
    expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(await res.json()).toEqual(raw);
  });

  it("/llms.txt serves the same text as the llms.txt in the repository", async () => {
    const res = llms();
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    const file = readFileSync(join(root, "llms.txt"), "utf8").replace(/\r\n/g, "\n");
    expect(await res.text()).toBe(file);
  });

  it("/llms-full.txt serves every section, with absolute links only", async () => {
    const res = llmsFull();
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    const text = await res.text();
    expect(text).toBe(renderLlmsFullTxt(manifest));
    for (const heading of ["## The problem", "## The central idea", "## How payments work", "## Claims and their proof", "## Limitations"]) {
      expect(text).toContain(heading);
    }
    const relative = [...text.matchAll(/\]\(([^)]+)\)/g)].map((x) => x[1]).filter((href) => !/^https?:\/\//.test(href ?? ""));
    expect(relative).toEqual([]);
  });
});

describe("the /project page's planner example", () => {
  it("still says what the manifest says: 36 lunch portions plus a 30-portion event fit, all on time", async () => {
    const { runScenario } = await import("@/lib/project/scenario");
    const r = runScenario();
    expect(r.mealPortions).toBe(36);
    expect(r.withoutEvent.summary).toMatchObject({ paidPortions: 36, atRiskPortions: 0, feasible: true });
    expect(r.withEvent.summary).toMatchObject({ paidPortions: 66, atRiskPortions: 0, feasible: true });
    expect(r.fits).toBe(true);
    expect(new Set(r.withEvent.batches.map((b) => b.stationName)).size).toBe(2);
    const text = manifest.solution.mealsAndCateringTogether.illustrativeScenario;
    for (const phrase of ["Hypothetical example", "36 paid portions", "30 portions at 13:00", "66 portions"]) expect(text).toContain(phrase);
  });
});
