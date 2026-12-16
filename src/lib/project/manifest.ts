/**
 * PROJECT_MANIFEST.json, typed and validated.
 *
 * The manifest at the repository root is the one place where Cadenro's public description lives: the /project
 * page, /project.json, /llms.txt, /llms-full.txt, PROJECT.md and the docs it renders (npm run docs:generate) all
 * read it, and npm run judge reads its claims. tests/unit/project-docs.test.ts checks it against the code.
 */
import { z } from "zod";
import raw from "../../../PROJECT_MANIFEST.json";

const text = z.string().min(1);
const texts = z.array(text).min(1);
const files = z.array(text);
const titled = z.strictObject({ title: text, detail: text });
const run = z.strictObject({ date: text, commit: text, command: text, result: text, source: text });

export const ManifestSchema = z.strictObject({
  manifestVersion: text,
  lastVerified: z.strictObject({ date: text, commit: text, note: text, judgeRun: run, hostedRun: run }),
  identity: z.strictObject({
    name: text,
    tagline: text,
    oneLine: text,
    /** A short scene for the top of the project page: the student and the kitchen, before any technical detail. */
    opening: texts,
    mission: text,
    vision: text,
    website: z.url(),
    projectOverview: z.url(),
    repository: z.url(),
    status: texts,
    workingName: text,
  }),
  executiveSummary: texts,
  team: z
    .strictObject({
      name: text,
      size: z.number().int().positive(),
      members: z.array(z.strictObject({ name: text, role: text.optional() })).min(1),
      origin: text,
      competition: z.strictObject({ name: text, host: text, url: z.url() }),
    })
    .refine((t) => t.members.length === t.size, { message: "team.size must equal the number of team.members" }),
  problem: z.strictObject({
    statement: text,
    whyWeChoseIt: texts,
    whyItMattersAtOAU: texts,
    studentPainPoints: z.array(titled).min(1),
    kitchenPainPoints: z.array(titled).min(1),
    painPointBasis: text,
    evidence: z
      .array(
        z.strictObject({
          id: text,
          title: text,
          authors: text,
          venue: text,
          date: text,
          type: text,
          url: z.url(),
          finding: text,
          limits: text,
        }),
      )
      .min(1),
  }),
  alternatives: z.array(z.strictObject({ name: text, howItWorks: text, limitation: text })).min(1),
  audience: z.strictObject({
    segments: z.array(z.strictObject({ name: text, need: text })).min(1),
    personas: z
      .array(
        z.strictObject({
          name: text,
          illustrative: z.literal(true),
          context: text,
          needs: texts,
          howCadenroHelps: text,
        }),
      )
      .min(1),
  }),
  useCases: z.array(z.strictObject({ id: text, title: text, illustrative: z.literal(true), story: text })).min(1),
  solution: z.strictObject({
    /** The 30-second version: what each audience does with Cadenro, three short points each. */
    atAGlance: z.array(z.strictObject({ audience: text, points: texts })).min(1),
    summary: text,
    centralInnovation: z.strictObject({
      statement: text,
      explanation: texts,
      chain: z.array(z.strictObject({ step: text, detail: text })).min(1),
    }),
    whyVerificationIsFundamental: texts,
    howVerifiedPaymentsDriveTheKitchen: z.array(z.strictObject({ aspect: text, detail: text, files })).min(1),
    mealsAndCateringTogether: z.strictObject({ explanation: texts, illustrativeScenario: text }),
    valueProposition: z.strictObject({ students: texts, kitchens: texts }),
    differentiation: z.array(z.strictObject({ point: text, detail: text })).min(1),
    innovation: z.array(z.strictObject({ title: text, detail: text, files })).min(1),
  }),
  capabilities: z
    .array(z.strictObject({ id: text, title: text, status: text, summary: text, details: texts, files }))
    .min(1),
  planner: z.strictObject({
    kind: text,
    algorithmVersion: text,
    notMachineLearning: text,
    inputs: texts,
    steps: texts,
    outputs: texts,
    guarantees: texts,
    otherFigures: texts,
    notImplemented: texts,
    illustrativeExample: text,
    files,
  }),
  payments: z.strictObject({
    provider: text,
    mode: text,
    documentation: text,
    operationsUsed: z
      .array(z.strictObject({ name: text, method: text, path: text, key: text, usedFor: text }))
      .min(1),
    lifecycle: texts,
    verificationRules: texts,
    reconciliation: texts,
    failureHandling: z.array(z.strictObject({ situation: text, behaviour: text })).min(1),
    liveModeGates: texts,
    splitPayments: text,
    evidenceDocument: text,
  }),
  engineering: z.strictObject({
    concurrency: texts,
    dataIntegrity: texts,
    authentication: texts,
    errorHandling: texts,
    backgroundJobs: text,
    techStack: z.array(z.strictObject({ layer: text, choice: text, why: text })).min(1),
    decisions: z.array(z.strictObject({ decision: text, reason: text, source: text })).min(1),
  }),
  experience: z.strictObject({ ux: texts, accessibility: texts, mobile: texts, reliability: texts }),
  evidence: z.strictObject({
    claims: z
      .array(
        z.strictObject({
          id: z.string().regex(/^[a-z0-9-]+$/),
          claim: text,
          proof: text,
          /** A test file path from the repository root and a regular expression on the test's title. */
          tests: z.array(z.strictObject({ file: text, title: text })).min(1),
          /** The fewest matching tests that must run and pass. */
          min: z.number().int().positive(),
          files,
        }),
      )
      .min(1),
    liveEvidence: z.strictObject({ claim: text, proof: text, files }),
    howToVerify: z.strictObject({
      live: texts,
      local: texts,
      commands: z.array(z.strictObject({ command: text, what: text })).min(1),
    }),
  }),
  impact: z.strictObject({
    practical: texts,
    economicPotential: texts,
    environmentalPotential: texts,
    measured: text,
    measurementPlan: texts,
  }),
  business: z.strictObject({
    modelStatus: text,
    model: texts,
    sustainability: texts,
    goToMarket: texts,
    scalability: texts,
  }),
  future: z.array(z.strictObject({ title: text, detail: text, status: z.enum(["planned", "evaluated"]) })).min(1),
  limitations: z.array(z.strictObject({ area: text, limitation: text, mitigation: text })).min(1),
  hackathon: z.strictObject({
    event: z.strictObject({
      name: text,
      host: text,
      url: z.url(),
      theme: text,
      rules: texts,
      submission: text,
      deadline: text,
      judging: text,
      verifiedOn: text,
      source: text,
    }),
    criteria: z
      .array(
        z.strictObject({
          id: text,
          title: text,
          weight: z.number().int().positive(),
          officialDescription: text,
          problem: text,
          approach: text,
          reasons: texts,
          features: texts,
          claims: z.array(text),
          files,
          howToVerify: texts,
          implications: text,
          limitations: texts,
        }),
      )
      .min(1),
    eligibility: z
      .array(
        z.strictObject({
          requirement: text,
          status: z.enum(["confirmed", "needs manual verification"]),
          evidence: text,
        }),
      )
      .min(1),
    submissionChecklist: z
      .array(z.strictObject({ item: text, status: z.enum(["ready", "needs manual verification"]), value: text }))
      .min(1),
  }),
  references: z.strictObject({
    publicResources: z.array(z.strictObject({ url: z.url(), what: text })).min(1),
    documents: z.array(z.strictObject({ path: text, what: text })).min(1),
  }),
});

export type Manifest = z.infer<typeof ManifestSchema>;

/** The manifest, parsed: a malformed manifest fails the build, the tests and every page that reads it. */
export const manifest: Manifest = ManifestSchema.parse(raw);
