/**
 * Renders PROJECT_MANIFEST.json as Markdown and plain text: PROJECT.md and the focused documents in docs/,
 * the README claims table, llms.txt and llms-full.txt. Pure functions with no I/O, so the docs generator, the
 * routes that serve /llms.txt and /llms-full.txt, and the drift test all produce byte-identical text.
 */
import type { Manifest } from "./manifest";

/** Where the text will be read: a file in the repository (links relative to its folder) or the web. */
export type Target = { kind: "repo"; dir: "" | "docs" } | { kind: "web" };

export const SOURCE_NOTE =
  "<!-- Source: PROJECT_MANIFEST.json. Edit the manifest, then run npm run docs:generate; npm run docs:check fails while this file is out of date. -->";

export const README_CLAIMS_START = "<!-- claims:start (from PROJECT_MANIFEST.json; npm run docs:generate) -->";
export const README_CLAIMS_END = "<!-- claims:end -->";

const H = (level: number, title: string) => `${"#".repeat(Math.min(level, 6))} ${title}`;
const bullets = (items: readonly string[]) => items.map((i) => `- ${i}`).join("\n");
const numbered = (items: readonly string[]) => items.map((i, n) => `${n + 1}. ${i}`).join("\n");
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n+/g, " ");
const table = (head: readonly string[], rows: ReadonlyArray<readonly string[]>) =>
  [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`)].join(
    "\n",
  );
const join = (...blocks: Array<string | false | undefined>) => blocks.filter(Boolean).join("\n\n");

/** A repository path as a link for the target: relative inside the repository, the GitHub page on the web. */
export function repoHref(m: Manifest, t: Target, path: string): string {
  const clean = path.replace(/\/+$/, "");
  const encoded = clean.replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/ /g, "%20");
  if (t.kind === "web") {
    const last = clean.split("/").pop() ?? "";
    const isFile = /\.[A-Za-z0-9]+$/.test(last);
    return `${m.identity.repository}/${isFile ? "blob" : "tree"}/main/${encoded}`;
  }
  if (t.dir === "docs") return encoded.startsWith("docs/") ? encoded.slice("docs/".length) : `../${encoded}`;
  return encoded;
}

const fileLink = (m: Manifest, t: Target, path: string) => `[\`${path}\`](${repoHref(m, t, path)})`;
const fileList = (m: Manifest, t: Target, files: readonly string[]) => files.map((f) => fileLink(m, t, f)).join(", ");
const where = (m: Manifest, t: Target, files: readonly string[]) => (files.length ? `Code: ${fileList(m, t, files)}.` : "");

/** A document from the manifest's list, by path, as a link from the target. */
function docLink(m: Manifest, t: Target, path: string, label = path): string {
  return `[${label}](${repoHref(m, t, path)})`;
}

// ---------------------------------------------------------------------------------------------------------------
// Sections. Each takes the heading level it starts at, so the same text can sit in any document.
// ---------------------------------------------------------------------------------------------------------------

/** The opening scene, then the 30-second version for each audience, ahead of any technical detail. */
export function sectionInBrief(m: Manifest, _t: Target, level: number): string {
  return join(
    ...m.identity.opening,
    H(level, `${m.identity.name} in 30 seconds`),
    ...m.solution.atAGlance.map((a) => join(`**${a.audience}**`, bullets(a.points))),
  );
}

export function sectionOverview(m: Manifest, _t: Target, level: number): string {
  const i = m.identity;
  return join(
    H(level, "What Cadenro is"),
    ...m.executiveSummary,
    `**Mission.** ${i.mission}`,
    `**Vision.** ${i.vision}`,
    H(level + 1, "Where it stands today"),
    bullets(i.status),
    i.workingName,
  );
}

/** "Eniola Akingbade (team lead), Jayeoba Victor and David Adedeji" */
export function teamMemberList(m: Manifest): string {
  const names = m.team.members.map((p) => (p.role ? `${p.name} (${p.role.charAt(0).toLowerCase()}${p.role.slice(1)})` : p.name));
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function sectionTeam(m: Manifest, _t: Target, level: number): string {
  const c = m.team.competition;
  return join(
    H(level, "Who builds it"),
    `${m.identity.name} is built by ${m.team.name} for [${c.name}](${c.url}), hosted by ${c.host}: ${teamMemberList(m)}.`,
    m.team.origin,
  );
}

export function sectionProblem(m: Manifest, _t: Target, level: number): string {
  const p = m.problem;
  const pains = (items: Manifest["problem"]["studentPainPoints"]) => bullets(items.map((x) => `**${x.title}.** ${x.detail}`));
  return join(
    H(level, "The problem"),
    p.statement,
    H(level + 1, "Why we chose it"),
    bullets(p.whyWeChoseIt),
    H(level + 1, "Why it matters at OAU"),
    bullets(p.whyItMattersAtOAU),
    H(level + 1, "What students run into"),
    pains(p.studentPainPoints),
    H(level + 1, "What kitchens run into"),
    pains(p.kitchenPainPoints),
    `> ${p.painPointBasis}`,
  );
}

export function sectionEvidence(m: Manifest, _t: Target, level: number): string {
  return join(
    H(level, "Research behind the problem"),
    "Each source is quoted for what it found and held to what it cannot show.",
    ...m.problem.evidence.map((e) =>
      join(
        H(level + 1, e.title),
        `${e.authors}. *${e.venue}*, ${e.date}. ${e.type}. <${e.url}>`,
        `**What it found.** ${e.finding}`,
        `**What it does not show.** ${e.limits}`,
      ),
    ),
  );
}

export function sectionAlternatives(m: Manifest, _t: Target, level: number): string {
  return join(
    H(level, "What students and kitchens do today"),
    table(
      ["Option", "How it works", "Where it falls short"],
      m.alternatives.map((a) => [a.name, a.howItWorks, a.limitation]),
    ),
  );
}

export function sectionAudience(m: Manifest, _t: Target, level: number): string {
  const a = m.audience;
  return join(
    H(level, "Who it is for"),
    bullets(a.segments.map((s) => `**${s.name}.** ${s.need}`)),
    H(level + 1, "Personas"),
    "These personas are illustrative composites written to design against. They are not real people and not research findings.",
    ...a.personas.map((p) =>
      join(H(level + 2, `${p.name} (illustrative)`), p.context, bullets(p.needs), `**How Cadenro helps.** ${p.howCadenroHelps}`),
    ),
  );
}

export function sectionUseCases(m: Manifest, _t: Target, level: number): string {
  return join(
    H(level, "Use cases"),
    "Each use case is a hypothetical example of how the product is meant to be used. None describes an observed order.",
    bullets(m.useCases.map((u) => `**${u.title}** (hypothetical). ${u.story}`)),
  );
}

export function sectionSolution(m: Manifest, _t: Target, level: number): string {
  const s = m.solution;
  return join(
    H(level, "What we built"),
    s.summary,
    `> ${s.centralInnovation.statement}`,
    H(level + 1, "For students"),
    bullets(s.valueProposition.students),
    H(level + 1, "For kitchens"),
    bullets(s.valueProposition.kitchens),
  );
}

export function sectionDifferentiation(m: Manifest, _t: Target, level: number): string {
  return join(H(level, "How it differs"), bullets(m.solution.differentiation.map((d) => `**${d.point}.** ${d.detail}`)));
}

export function sectionCentralInnovation(m: Manifest, t: Target, level: number): string {
  const s = m.solution;
  const c = s.centralInnovation;
  return join(
    H(level, "The central idea"),
    `> ${c.statement}`,
    ...c.explanation,
    H(level + 1, "From a verified payment to a plate"),
    numbered(c.chain.map((x) => `**${x.step}.** ${x.detail}`)),
    H(level + 1, "Why verification comes first"),
    bullets(s.whyVerificationIsFundamental),
    H(level + 1, "How verified payments drive the kitchen"),
    table(
      ["What it decides", "How", "Code"],
      s.howVerifiedPaymentsDriveTheKitchen.map((x) => [x.aspect, x.detail, fileList(m, t, x.files)]),
    ),
    H(level + 1, "Meals and catering, planned together"),
    ...s.mealsAndCateringTogether.explanation,
    `> ${s.mealsAndCateringTogether.illustrativeScenario}`,
  );
}

export function sectionInnovation(m: Manifest, t: Target, level: number): string {
  return join(
    H(level, "What is new in the approach"),
    ...m.solution.innovation.map((x) => join(H(level + 1, x.title), x.detail, where(m, t, x.files))),
  );
}

export function sectionCapabilities(m: Manifest, t: Target, level: number): string {
  return join(
    H(level, "What it does"),
    ...m.capabilities.map((c) =>
      join(H(level + 1, c.title), `*Status: ${c.status}.* ${c.summary}`, bullets(c.details), where(m, t, c.files)),
    ),
  );
}

export function sectionPlanner(m: Manifest, t: Target, level: number): string {
  const p = m.planner;
  return join(
    H(level, "How the kitchen plan is made"),
    `${p.kind} Algorithm version \`${p.algorithmVersion}\`.`,
    `> ${p.notMachineLearning}`,
    H(level + 1, "What it reads"),
    bullets(p.inputs),
    H(level + 1, "What it does"),
    numbered(p.steps),
    H(level + 1, "What it returns"),
    bullets(p.outputs),
    H(level + 1, "What it guarantees"),
    bullets(p.guarantees),
    H(level + 1, "Other figures on the kitchen dashboard"),
    bullets(p.otherFigures),
    H(level + 1, "Not built"),
    bullets(p.notImplemented),
    H(level + 1, "Worked example"),
    p.illustrativeExample,
    where(m, t, p.files),
  );
}

export function sectionPayments(m: Manifest, t: Target, level: number): string {
  const p = m.payments;
  return join(
    H(level, "How payments work"),
    `**Provider:** ${p.provider}. **Mode:** ${p.mode}. **Provider documentation:** ${p.documentation}.`,
    H(level + 1, "Novac operations used"),
    table(
      ["Operation", "Call", "Key", "Used for"],
      p.operationsUsed.map((o) => [o.name, `\`${o.method} ${o.path}\``, o.key, o.usedFor]),
    ),
    H(level + 1, "Lifecycle"),
    numbered(p.lifecycle),
    H(level + 1, "When an order counts as paid"),
    bullets(p.verificationRules),
    H(level + 1, "Reconciliation"),
    bullets(p.reconciliation),
    H(level + 1, "When something goes wrong"),
    table(
      ["Situation", "What Cadenro does"],
      p.failureHandling.map((f) => [f.situation, f.behaviour]),
    ),
    H(level + 1, "Before real money"),
    bullets(p.liveModeGates),
    `**Split payments.** ${p.splitPayments}`,
    `The calls, the redacted sandbox evidence and the audit against Novac's documentation: ${docLink(m, t, p.evidenceDocument)}.`,
  );
}

export function sectionEngineering(m: Manifest, _t: Target, level: number): string {
  const e = m.engineering;
  return join(
    H(level, "Engineering"),
    H(level + 1, "Concurrency"),
    bullets(e.concurrency),
    H(level + 1, "Data integrity"),
    bullets(e.dataIntegrity),
    H(level + 1, "Accounts and roles"),
    bullets(e.authentication),
    H(level + 1, "Errors and failure"),
    bullets(e.errorHandling),
    H(level + 1, "Background work"),
    e.backgroundJobs,
    H(level + 1, "Stack"),
    table(
      ["Layer", "Choice", "Why"],
      e.techStack.map((s) => [s.layer, s.choice, s.why]),
    ),
    H(level + 1, "Decisions"),
    table(
      ["Decision", "Reason", "Recorded in"],
      e.decisions.map((d) => [d.decision, d.reason, d.source]),
    ),
  );
}

export function sectionExperience(m: Manifest, _t: Target, level: number): string {
  const x = m.experience;
  return join(
    H(level, "Experience"),
    H(level + 1, "Interface"),
    bullets(x.ux),
    H(level + 1, "Accessibility"),
    bullets(x.accessibility),
    H(level + 1, "Mobile"),
    bullets(x.mobile),
    H(level + 1, "Reliability"),
    bullets(x.reliability),
  );
}

/** The claims with their proof, as the README shows them. */
export function claimsTable(m: Manifest): string {
  return table(
    ["Claim", "Proof"],
    [...m.evidence.claims.map((c) => [c.claim, c.proof]), [m.evidence.liveEvidence.claim, m.evidence.liveEvidence.proof]],
  );
}

export function sectionClaims(m: Manifest, t: Target, level: number): string {
  const ev = m.evidence;
  return join(
    H(level, "Claims and their proof"),
    "Every claim below is checked on each run of `npm run judge`: the named tests must run, pass, and be at least as many as stated, so a renamed or deleted test fails its claim instead of passing silently.",
    ...ev.claims.map((c) =>
      join(
        H(level + 1, c.claim),
        c.proof,
        `**Checked by** at least ${c.min} passing test${c.min === 1 ? "" : "s"}: ${c.tests
          .map((x) => `${fileLink(m, t, x.file)} with titles matching \`/${x.title}/\``)
          .join("; ")}.`,
        where(m, t, c.files),
      ),
    ),
    H(level + 1, ev.liveEvidence.claim),
    ev.liveEvidence.proof,
    where(m, t, ev.liveEvidence.files),
  );
}

export function sectionLastVerified(m: Manifest, t: Target, level: number): string {
  const v = m.lastVerified;
  const runLine = (label: string, r: Manifest["lastVerified"]["judgeRun"]) =>
    `- **${label}** (${r.date}, commit \`${r.commit}\`): \`${r.command}\`. ${r.result}. Recorded in ${docLink(m, t, r.source)}.`;
  return join(
    H(level, "Last verified"),
    `Last checked on ${v.date}. ${v.note}`,
    [runLine("Local run", v.judgeRun), runLine("Hosted run", v.hostedRun)].join("\n"),
  );
}

export function sectionHowToVerify(m: Manifest, _t: Target, level: number): string {
  const h = m.evidence.howToVerify;
  return join(
    H(level, "Check it yourself"),
    H(level + 1, "On the live app"),
    numbered(h.live),
    H(level + 1, "On your machine"),
    numbered(h.local),
    table(
      ["Command", "What it does"],
      h.commands.map((c) => [`\`${c.command}\``, c.what]),
    ),
  );
}

export function sectionImpact(m: Manifest, _t: Target, level: number): string {
  const i = m.impact;
  return join(
    H(level, "Impact"),
    `> **Measured so far.** ${i.measured}`,
    H(level + 1, "What it changes in practice"),
    bullets(i.practical),
    H(level + 1, "Economic potential (not measured)"),
    bullets(i.economicPotential),
    H(level + 1, "Environmental potential (not measured)"),
    bullets(i.environmentalPotential),
    H(level + 1, "How we will measure it"),
    numbered(i.measurementPlan),
  );
}

export function sectionBusiness(m: Manifest, _t: Target, level: number): string {
  const b = m.business;
  return join(
    H(level, "Business model"),
    `> ${b.modelStatus}`,
    bullets(b.model),
    H(level + 1, "Sustainability"),
    bullets(b.sustainability),
    H(level + 1, "Getting started on campus"),
    bullets(b.goToMarket),
    H(level + 1, "Scaling"),
    bullets(b.scalability),
  );
}

export function sectionFuture(m: Manifest, _t: Target, level: number): string {
  return join(
    H(level, "What comes next"),
    "Nothing in this list is built. *Planned* means we intend to build it; *evaluated* means we looked at it and decided when it would be worth building.",
    bullets(m.future.map((f) => `**${f.title}** (${f.status}). ${f.detail}`)),
  );
}

export function sectionLimitations(m: Manifest, t: Target, level: number): string {
  return join(
    H(level, "Limitations"),
    table(
      ["Area", "Limitation", "What we do about it"],
      m.limitations.map((l) => [l.area, l.limitation, l.mitigation]),
    ),
    `The full list: ${docLink(m, t, "docs/KNOWN_LIMITATIONS.md")}.`,
  );
}

export function sectionHackathon(m: Manifest, t: Target, level: number): string {
  const h = m.hackathon;
  const e = h.event;
  const claimById = new Map(m.evidence.claims.map((c) => [c.id, c.claim]));
  return join(
    H(level, `${e.name}: requirements and how Cadenro meets them`),
    `The challenge, as ${e.host} states it: *"${e.theme}"*`,
    `Read on ${e.verifiedOn} from ${e.source}.`,
    H(level + 1, "Rules"),
    bullets(e.rules.map((r) => `"${r}"`)),
    `**What to submit.** "${e.submission}"`,
    `**Deadline.** ${e.deadline}.`,
    `**Judging.** ${e.judging}`,
    H(level + 1, "Judging criteria at a glance"),
    table(
      ["Criterion", "Weight", "Official description"],
      h.criteria.map((c) => [c.title, `${c.weight}%`, `"${c.officialDescription}"`]),
    ),
    ...h.criteria.map((c) =>
      join(
        H(level + 1, `${c.title} (${c.weight}%)`),
        `**Official requirement.** "${c.officialDescription}"`,
        `**The problem it asks us to solve.** ${c.problem}`,
        `**Our approach.** ${c.approach}`,
        H(level + 2, "Why we took this approach"),
        bullets(c.reasons),
        H(level + 2, "What we built for it"),
        bullets(c.features),
        c.claims.length > 0 &&
          join(
            H(level + 2, "Evidence"),
            bullets(c.claims.map((id) => `${claimById.get(id) ?? id} (claim \`${id}\` in ${docLink(m, t, "docs/TECHNICAL_EVIDENCE.md")})`)),
          ),
        H(level + 2, "Where to look"),
        fileList(m, t, c.files),
        H(level + 2, "How to verify"),
        numbered(c.howToVerify),
        `**What this means.** ${c.implications}`,
        H(level + 2, "Limits"),
        bullets(c.limitations),
      ),
    ),
    H(level + 1, "Eligibility"),
    "*Confirmed* means the repository or the live app shows it. *Needs manual verification* means it cannot be shown from the code and the team or the organisers must confirm it.",
    table(
      ["Rule", "Status", "Evidence"],
      h.eligibility.map((x) => [x.requirement, x.status, x.evidence]),
    ),
    H(level + 1, "Submission checklist"),
    table(
      ["Item", "Status", "Value"],
      h.submissionChecklist.map((x) => [x.item, x.status, x.value]),
    ),
  );
}

export function sectionReferences(m: Manifest, t: Target, level: number): string {
  const r = m.references;
  return join(
    H(level, "References"),
    H(level + 1, "Public resources"),
    bullets(r.publicResources.map((x) => `<${x.url}>: ${x.what}`)),
    H(level + 1, "Documents in the repository"),
    bullets(r.documents.map((d) => `${docLink(m, t, d.path)}: ${d.what}`)),
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Documents.
// ---------------------------------------------------------------------------------------------------------------

function header(m: Manifest, t: Target, self: string, title: string, intro: string): string {
  const i = m.identity;
  const docs: Array<[string, string]> = [
    ["README.md", "README"],
    ["PROJECT.md", "Project overview"],
    ["ARCHITECTURE.md", "Architecture"],
  ];
  const nav = [
    `[Live app](${i.website})`,
    `[Why we built Cadenro](${i.projectOverview})`,
    ...docs.filter(([path]) => path !== self).map(([path, label]) => docLink(m, t, path, label)),
  ];
  return join(SOURCE_NOTE, `# ${title}`, intro, nav.join(" · "));
}

const end = (s: string) => `${s.trimEnd()}\n`;

/** PROJECT.md: the whole story in one place, pointing to the focused documents for depth. */
export function renderProjectMd(m: Manifest): string {
  const t: Target = { kind: "repo", dir: "" };
  return end(
    join(
      header(m, t, "PROJECT.md", `${m.identity.name}: ${m.identity.tagline}`, m.identity.oneLine),
      sectionInBrief(m, t, 2),
      sectionOverview(m, t, 2),
      sectionTeam(m, t, 2),
      sectionProblem(m, t, 2),
      `The research behind the problem, who Cadenro is for and how we will measure its effect: ${docLink(m, t, "docs/CAMPUS_IMPACT.md")}.`,
      sectionSolution(m, t, 2),
      `The central idea in depth, and how the cooking plan is made: ${docLink(m, t, "docs/INNOVATION.md")}.`,
      sectionCapabilities(m, t, 2),
      sectionExperience(m, t, 2),
      sectionBusiness(m, t, 2),
      sectionFuture(m, t, 2),
      sectionLimitations(m, t, 2),
      sectionLastVerified(m, t, 2),
      sectionHowToVerify(m, t, 2),
      `Every technical claim with the tests that prove it: ${docLink(m, t, "docs/TECHNICAL_EVIDENCE.md")}. The judging criteria, rule by rule: ${docLink(
        m,
        t,
        "docs/HACKATHON_REQUIREMENTS.md",
      )}.`,
      sectionReferences(m, t, 2),
    ),
  );
}

export function renderHackathonMd(m: Manifest): string {
  const t: Target = { kind: "repo", dir: "docs" };
  return end(
    join(
      header(
        m,
        t,
        "",
        "Hackathon requirements",
        `How ${m.identity.name} answers each judging criterion, eligibility rule and submission item of ${m.hackathon.event.name}. The quoted text is the organisers' own; everything else points to code, tests or a recorded decision.`,
      ),
      sectionHackathon(m, t, 1).replace(/^# .*\n\n/, ""),
      sectionLastVerified(m, t, 2),
    ),
  );
}

export function renderTechnicalEvidenceMd(m: Manifest): string {
  const t: Target = { kind: "repo", dir: "docs" };
  return end(
    join(
      header(
        m,
        t,
        "",
        "Technical evidence",
        "Each technical claim, the tests that prove it and the code behind it, then how payments, concurrency, data integrity and access control are built.",
      ),
      sectionLastVerified(m, t, 2),
      sectionClaims(m, t, 2),
      sectionPayments(m, t, 2),
      sectionEngineering(m, t, 2),
      sectionHowToVerify(m, t, 2),
    ),
  );
}

export function renderCampusImpactMd(m: Manifest): string {
  const t: Target = { kind: "repo", dir: "docs" };
  return end(
    join(
      header(
        m,
        t,
        "",
        "Campus impact",
        "The problem on campus, the research behind it and what that research cannot show, who Cadenro is for, and how we will measure whether it helps. Nothing here is a measured result unless it says so.",
      ),
      sectionProblem(m, t, 2),
      sectionEvidence(m, t, 2),
      sectionAlternatives(m, t, 2),
      sectionAudience(m, t, 2),
      sectionUseCases(m, t, 2),
      sectionImpact(m, t, 2),
    ),
  );
}

export function renderInnovationMd(m: Manifest): string {
  const t: Target = { kind: "repo", dir: "docs" };
  return end(
    join(
      header(
        m,
        t,
        "",
        "Innovation",
        "What is new in how Cadenro works, how the cooking plan is made, and what is deliberately not built. The planner is a deterministic scheduling algorithm, not machine learning.",
      ),
      sectionCentralInnovation(m, t, 2),
      sectionInnovation(m, t, 2),
      sectionDifferentiation(m, t, 2),
      sectionPlanner(m, t, 2),
    ),
  );
}

const PUBLIC_PAGES: Array<[path: string, title: string, what: string]> = [
  ["/", "Home", "What Cadenro does for students and kitchens"],
  ["/marketplace", "Menus", "The kitchens and meals on the site (sample data for the demonstration)"],
  ["/how-it-works", "How it works", "An order from reservation and payment to pickup"],
  ["/for-vendors", "For kitchens", "What Cadenro gives a campus kitchen"],
  ["/help", "Help & FAQ", "Answers for students and kitchens"],
  ["/feedback", "Give feedback", "A short form for students, kitchens and organisers; the team reads every answer"],
];

/** llms.txt: a short, linked summary in the llms.txt format, for language-model tools reading the site. */
export function renderLlmsTxt(m: Manifest): string {
  const t: Target = { kind: "web" };
  const i = m.identity;
  const site = i.website.replace(/\/+$/, "");
  return end(
    join(
      `# ${i.name}`,
      `> ${i.oneLine}`,
      m.executiveSummary[0],
      bullets(i.status),
      H(2, "Project"),
      bullets([
        `[Why we built Cadenro](${i.projectOverview}): the problem, the approach, the evidence and the limits`,
        `[Project manifest](${site}/project.json): the same facts as JSON, the source every page and document is built from`,
        `[Full text](${site}/llms-full.txt): everything in the manifest as one plain-text document`,
      ]),
      H(2, "Product"),
      bullets(PUBLIC_PAGES.map(([p, title, what]) => `[${title}](${site}${p === "/" ? "" : p}): ${what}`)),
      H(2, "Source and documentation"),
      bullets([`[Repository](${i.repository}): the source code, tests and documents`, ...m.references.documents.map((d) => `${docLink(m, t, d.path)}: ${d.what}`)]),
      H(2, "Optional"),
      bullets(m.problem.evidence.map((e) => `[${e.title}](${e.url}): ${e.venue}, ${e.date}`)),
    ),
  );
}

/** llms-full.txt: every section of the manifest once, in reading order, with links that work on the web. */
export function renderLlmsFullTxt(m: Manifest): string {
  const t: Target = { kind: "web" };
  const i = m.identity;
  return end(
    join(
      `# ${i.name}: ${i.tagline}`,
      `> ${i.oneLine}`,
      `Live app: ${i.website}. Project overview: ${i.projectOverview}. Source: ${i.repository}. Built from PROJECT_MANIFEST.json, version ${m.manifestVersion}.`,
      sectionInBrief(m, t, 2),
      sectionOverview(m, t, 2),
      sectionTeam(m, t, 2),
      sectionProblem(m, t, 2),
      sectionEvidence(m, t, 2),
      sectionAlternatives(m, t, 2),
      sectionAudience(m, t, 2),
      sectionUseCases(m, t, 2),
      sectionSolution(m, t, 2),
      sectionCentralInnovation(m, t, 2),
      sectionInnovation(m, t, 2),
      sectionDifferentiation(m, t, 2),
      sectionCapabilities(m, t, 2),
      sectionPlanner(m, t, 2),
      sectionPayments(m, t, 2),
      sectionEngineering(m, t, 2),
      sectionExperience(m, t, 2),
      sectionClaims(m, t, 2),
      sectionLastVerified(m, t, 2),
      sectionHowToVerify(m, t, 2),
      sectionImpact(m, t, 2),
      sectionBusiness(m, t, 2),
      sectionFuture(m, t, 2),
      sectionLimitations(m, t, 2),
      sectionHackathon(m, t, 2),
      sectionReferences(m, t, 2),
    ),
  );
}

/** Replaces the README's claims table between its markers, leaving the rest of the README as written. */
export function renderReadme(m: Manifest, current: string): string {
  const start = current.indexOf(README_CLAIMS_START);
  const stop = current.indexOf(README_CLAIMS_END);
  if (start < 0 || stop < start) throw new Error("README.md has no claims markers");
  return `${current.slice(0, start + README_CLAIMS_START.length)}\n${claimsTable(m)}\n${current.slice(stop)}`;
}

/** Every generated file: its path from the repository root and its content. README is handled separately. */
export function renderAll(m: Manifest): Array<{ path: string; content: string }> {
  return [
    { path: "PROJECT.md", content: renderProjectMd(m) },
    { path: "llms.txt", content: renderLlmsTxt(m) },
    { path: "docs/HACKATHON_REQUIREMENTS.md", content: renderHackathonMd(m) },
    { path: "docs/TECHNICAL_EVIDENCE.md", content: renderTechnicalEvidenceMd(m) },
    { path: "docs/CAMPUS_IMPACT.md", content: renderCampusImpactMd(m) },
    { path: "docs/INNOVATION.md", content: renderInnovationMd(m) },
  ];
}
