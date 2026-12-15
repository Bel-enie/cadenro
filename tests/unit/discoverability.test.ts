/** Structured data, the sitemap and robots.txt describe only public, real facts and point only at public pages. */
import { describe, expect, it } from "vitest";
import { structuredData, structuredDataJson } from "@/lib/project/structured-data";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";

const SITE = "https://cadenro.vercel.app";

describe("structured data", () => {
  const data = structuredData(SITE);
  const nodes = data["@graph"] as Array<Record<string, unknown>>;

  it("describes the website, the team, the application, the overview and the source code", () => {
    expect(data["@context"]).toBe("https://schema.org");
    expect(nodes.map((n) => n["@type"]).sort()).toEqual(["Article", "Organization", "SoftwareApplication", "SoftwareSourceCode", "WebSite"]);
  });

  it("links nodes only to ids that exist, and uses absolute URLs", () => {
    const ids = new Set(nodes.map((n) => n["@id"]));
    expect(ids.size).toBe(nodes.length);
    const refs: string[] = [];
    const urls: string[] = [];
    const walk = (v: unknown, key = "") => {
      if (Array.isArray(v)) v.forEach((x) => walk(x, key));
      else if (v && typeof v === "object") {
        const o = v as Record<string, unknown>;
        if (Object.keys(o).length === 1 && typeof o["@id"] === "string") refs.push(o["@id"]);
        for (const [k, x] of Object.entries(o)) walk(x, k);
      } else if (typeof v === "string" && ["url", "logo", "sameAs", "codeRepository"].includes(key)) urls.push(v);
    };
    nodes.forEach((n) => walk(n));
    expect(refs.filter((r) => !ids.has(r))).toEqual([]);
    expect(urls.filter((u) => !/^https:\/\//.test(u))).toEqual([]);
  });

  it("claims no ratings, reviews, prices or user numbers", () => {
    const json = structuredDataJson(SITE);
    for (const key of ["aggregateRating", "review", "offers", "interactionStatistic", "userInteractionCount"]) expect(json).not.toContain(`"${key}"`);
    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual(data);
  });
});

describe("sitemap and robots", () => {
  it("list the public pages, including the project overview, and keep accounts and the API out", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/project");
    expect(urls.every((p) => !/^\/(app|vendor|admin|api|auth|mock-checkout)(\/|$)/.test(p))).toBe(true);
    const rules = robots().rules;
    const disallow = (Array.isArray(rules) ? rules : [rules]).flatMap((r) => r.disallow ?? []);
    expect(disallow).toEqual(expect.arrayContaining(["/app", "/vendor", "/admin", "/api", "/auth", "/mock-checkout"]));
    expect(disallow).not.toContain("/project");
  });
});
