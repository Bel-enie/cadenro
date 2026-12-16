/**
 * Schema.org structured data for the public site, from PROJECT_MANIFEST.json: the website, the team behind it,
 * the application and its source code. Descriptive facts only: no ratings, reviews, prices or user counts.
 */
import { BRAND } from "@/lib/brand";
import { manifest as m } from "./manifest";

export function structuredData(site: string) {
  const org = `${site}/#organization`;
  const app = `${site}/#application`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${site}/#website`,
        url: `${site}/`,
        name: BRAND.name,
        description: m.identity.oneLine,
        inLanguage: "en-NG",
        publisher: { "@id": org },
      },
      {
        "@type": "Organization",
        "@id": org,
        name: m.team.name,
        url: `${site}/project`,
        member: m.team.members.map((p) => ({ "@type": "Person", name: p.name })),
        logo: `${site}/brand/icon-512.png`,
        sameAs: [m.identity.repository],
      },
      {
        "@type": "SoftwareApplication",
        "@id": app,
        name: BRAND.name,
        url: `${site}/`,
        description: `${m.identity.oneLine} ${m.solution.centralInnovation.statement}`,
        applicationCategory: "BusinessApplication",
        applicationSubCategory: "Campus food pre-ordering and kitchen production planning",
        operatingSystem: "Web browser",
        creator: { "@id": org },
        audience: { "@type": "Audience", audienceType: "Students and campus food kitchens at Obafemi Awolowo University" },
        sameAs: [m.identity.repository],
        subjectOf: { "@id": `${site}/project#article` },
      },
      {
        "@type": "Article",
        "@id": `${site}/project#article`,
        headline: "Why we built Cadenro",
        url: `${site}/project`,
        author: { "@id": org },
        about: { "@id": app },
        dateModified: m.lastVerified.date,
      },
      {
        "@type": "SoftwareSourceCode",
        "@id": `${site}/#source`,
        name: `${BRAND.name} source code`,
        codeRepository: m.identity.repository,
        programmingLanguage: ["TypeScript", "SQL"],
        runtimePlatform: "Node.js",
        targetProduct: { "@id": app },
        author: { "@id": org },
      },
    ],
  };
}

/** The JSON-LD for a <script type="application/ld+json">, with "<" escaped so it cannot close the tag. */
export function structuredDataJson(site: string): string {
  return JSON.stringify(structuredData(site)).replace(/</g, "\\u003c");
}
