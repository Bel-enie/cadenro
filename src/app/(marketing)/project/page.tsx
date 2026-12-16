import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Badge, buttonClass, cn } from "@/components/ui";
import { manifest as m } from "@/lib/project/manifest";
import { repoHref, teamMemberList } from "@/lib/project/render";
import { EVENT_ORDER_ID, SCENARIO, at, runScenario } from "@/lib/project/scenario";
import type { Plan } from "@/modules/planning/planner";
import { publicFeedback, type PublicFeedback } from "@/modules/feedback";
import { TesterQuote } from "@/components/feedback/tester-quote";

const description =
  "Why Team Offscript built Cadenro for OAU: the campus food problem, how verified Novac payments drive what kitchens cook, and the evidence for every technical claim.";

export const metadata: Metadata = {
  title: { absolute: "Why we built Cadenro" },
  description,
  alternates: { canonical: "/project" },
  openGraph: { title: "Why we built Cadenro", description, url: "/project", type: "article" },
  twitter: { title: "Why we built Cadenro", description },
};

// The tester quotes come from the database; everything else on the page comes from the manifest.
export const revalidate = 60;

const web = { kind: "web" } as const;
const source = (path: string) => repoHref(m, web, path);
const fmt = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });

const SECTIONS = [
  ["brief", "In 30 seconds"],
  ["problem", "The problem"],
  ["idea", "The idea"],
  ["kitchen", "In the kitchen"],
  ["built", "What we built"],
  ["evidence", "Evidence"],
  ["testers", "What testers said"],
  ["criteria", "Judging criteria"],
  ["pilot", "Pilot readiness"],
  ["next", "What comes next"],
  ["team", "Team"],
] as const;

/** Published tester answers, or null when there are none or the database cannot be reached (the section is then left out). */
async function testerFeedback(): Promise<PublicFeedback | null> {
  try {
    const f = await publicFeedback();
    return f.quotes.length > 0 ? f : null;
  } catch {
    return null;
  }
}

export default async function ProjectPage() {
  const scenario = runScenario();
  const testers = await testerFeedback();
  const sections = SECTIONS.filter(([id]) => id !== "testers" || testers);
  const claimById = new Map(m.evidence.claims.map((c) => [c.id, c]));
  return (
    <article className="pb-20">
      {/* Opening */}
      <header className="border-b border-border bg-surface-2/60">
        <div className="mx-auto max-w-4xl px-4 pb-12 pt-14 sm:px-6 sm:pt-20">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Project overview</p>
          <h1 className="mt-3 text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">Why we built Cadenro</h1>
          <p className="mt-4 text-sm text-muted">
            By {m.team.name}: {teamMemberList(m)}.
          </p>
          <div className="mt-6 max-w-3xl space-y-4 text-lg leading-relaxed text-ink">
            {m.identity.opening.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <p className="mt-8 max-w-3xl font-display text-2xl leading-snug text-ink sm:text-[1.75rem]">
            {m.solution.centralInnovation.statement}
          </p>
          <div className="mt-6 max-w-2xl space-y-4 text-muted">
            {m.executiveSummary.slice(0, 2).map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="Where the project stands">
            <li>
              <Badge tone="info">Novac test mode: no real money has moved</Badge>
            </li>
            <li>
              <Badge tone="warning">Sample kitchens and menus</Badge>
            </li>
            <li>
              <Badge>No pilot yet</Badge>
            </li>
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/marketplace" className={buttonClass("primary", "lg")}>
              Try the live app <ArrowRight className="size-4" aria-hidden />
            </Link>
            <a href={m.identity.repository} className={buttonClass("secondary", "lg")}>
              Read the source
            </a>
          </div>
          <nav aria-label="On this page" className="mt-10">
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {sections.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="text-muted underline-offset-4 hover:text-primary hover:underline">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        {/* The 30-second version */}
        <Section id="brief" eyebrow="At a glance" title={`${m.identity.name} in 30 seconds`}>
          <div className="grid gap-4 md:grid-cols-3">
            {m.solution.atAGlance.map((a) => (
              <ValueCard key={a.audience} title={a.audience} items={a.points} />
            ))}
          </div>
        </Section>

        {/* Problem */}
        <Section id="problem" eyebrow="The problem" title="Everyone wants food at the same moment">
          <p className="max-w-3xl text-lg leading-relaxed">{m.problem.statement}</p>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <PainList title="What students run into" items={m.problem.studentPainPoints} />
            <PainList title="What kitchens run into" items={m.problem.kitchenPainPoints} />
          </div>
          <p className="mt-4 text-sm text-muted">{m.problem.painPointBasis}</p>
          <Disclosure summary="Why we chose this problem, and why at OAU">
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="font-semibold">Why we chose it</h3>
                <Bullets items={m.problem.whyWeChoseIt} />
              </div>
              <div>
                <h3 className="font-semibold">Why it matters at OAU</h3>
                <Bullets items={m.problem.whyItMattersAtOAU} />
              </div>
            </div>
          </Disclosure>
          <Disclosure summary="The research behind it, and what it cannot show">
            <div className="space-y-5">
              {m.problem.evidence.map((e) => (
                <div key={e.id}>
                  <p className="font-semibold">
                    <a href={e.url} className="underline-offset-4 hover:text-primary hover:underline" rel="noreferrer" target="_blank">
                      {e.title}
                    </a>
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {e.authors} · {e.venue} · {e.date}
                  </p>
                  <p className="mt-2 text-sm">{e.finding}</p>
                  <p className="mt-1 text-sm text-muted">
                    <span className="font-medium text-ink">What it does not show: </span>
                    {e.limits}
                  </p>
                </div>
              ))}
            </div>
          </Disclosure>
        </Section>

        {/* Idea */}
        <Section id="idea" eyebrow="The idea" title="The payment is where the kitchen's day starts">
          <div className="max-w-3xl space-y-4 text-lg leading-relaxed">
            {m.solution.centralInnovation.explanation.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:-mx-24 lg:grid-cols-5" aria-label="From a verified payment to a plate">
            {m.solution.centralInnovation.chain.map((s, i, all) => (
              <li key={s.step} className="relative">
                <div className="h-full rounded-card border border-border bg-surface p-4 shadow-card">
                  <span className="grid size-8 place-items-center rounded-full bg-primary text-sm font-semibold text-white tabular">{i + 1}</span>
                  <p className="mt-3 font-semibold leading-snug">{s.step}</p>
                  <p className="mt-1.5 text-sm text-muted">{s.detail}</p>
                </div>
                {i < all.length - 1 && (
                  <span aria-hidden className="absolute -bottom-3 left-8 z-10 h-3 w-px bg-faint sm:hidden lg:-right-3 lg:bottom-auto lg:left-auto lg:top-10 lg:block lg:h-px lg:w-3" />
                )}
              </li>
            ))}
          </ol>

          <div className="mt-12 rounded-showcase bg-cocoa p-6 text-white sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Why verification comes first</p>
            <div className="mt-4 space-y-3 text-white/85">
              {m.solution.whyVerificationIsFundamental.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <VerificationDiagram />
          </div>
        </Section>

        {/* Kitchen */}
        <Section id="kitchen" eyebrow="In the kitchen" title="How a verified payment becomes a cooking plan">
          <dl className="grid gap-4 sm:grid-cols-2">
            {m.solution.howVerifiedPaymentsDriveTheKitchen.map((x) => (
              <div key={x.aspect} className="rounded-card border border-border bg-surface p-5">
                <dt className="font-semibold">{x.aspect}</dt>
                <dd className="mt-1.5 text-sm text-muted">{x.detail}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-12">
            <h3 className="text-xl font-semibold tracking-tight">Meals and catering, planned together</h3>
            <div className="mt-3 max-w-3xl space-y-3 text-muted">
              {m.solution.mealsAndCateringTogether.explanation.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <ScenarioFigure scenario={scenario} />
          </div>

          <Disclosure summary="How the planner works, and what it is not">
            <p className="text-sm">
              {m.planner.kind} Algorithm version <code className="rounded bg-surface-2 px-1 py-0.5 text-xs">{m.planner.algorithmVersion}</code>.
            </p>
            <p className="mt-3 rounded-card border border-border bg-surface-2/60 p-4 text-sm">{m.planner.notMachineLearning}</p>
            <div className="mt-5 grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="font-semibold">Steps</h3>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-muted">
                  {m.planner.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
              <div>
                <h3 className="font-semibold">Guarantees</h3>
                <Bullets items={m.planner.guarantees} />
                <h3 className="mt-5 font-semibold">Not built</h3>
                <Bullets items={m.planner.notImplemented} />
              </div>
            </div>
            <SourceLinks files={m.planner.files} />
          </Disclosure>
        </Section>

        {/* Built */}
        <Section id="built" eyebrow="What we built" title="One system from reservation to handover">
          <p className="max-w-3xl text-muted">{m.solution.summary}</p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <ValueCard title="For students" items={m.solution.valueProposition.students} />
            <ValueCard title="For kitchens" items={m.solution.valueProposition.kitchens} />
          </div>
          <div className="mt-8 divide-y divide-border rounded-card border border-border bg-surface">
            {m.capabilities.map((c) => (
              <details key={c.id} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 [&::-webkit-details-marker]:hidden">
                  <span>
                    <span className="block font-semibold">{c.title}</span>
                    <span className="mt-0.5 block text-xs text-muted">{c.status}</span>
                  </span>
                  <ChevronDown className="mt-1 size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="mt-3 text-sm">{c.summary}</p>
                <Bullets items={c.details} />
                <SourceLinks files={c.files} />
              </details>
            ))}
          </div>
          <Disclosure summary="How payments with Novac work">
            <p className="text-sm text-muted">
              {m.payments.provider}, {m.payments.mode}.
            </p>
            <div className="mt-4 grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="font-semibold">Lifecycle</h3>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-muted">
                  {m.payments.lifecycle.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
              <div>
                <h3 className="font-semibold">When an order counts as paid</h3>
                <Bullets items={m.payments.verificationRules} />
              </div>
            </div>
            <h3 className="mt-6 font-semibold">When something goes wrong</h3>
            <dl className="mt-2 divide-y divide-border rounded-card border border-border text-sm">
              {m.payments.failureHandling.map((f) => (
                <div key={f.situation} className="grid gap-1 p-3 sm:grid-cols-[2fr_3fr] sm:gap-4">
                  <dt className="font-medium">{f.situation}</dt>
                  <dd className="text-muted">{f.behaviour}</dd>
                </div>
              ))}
            </dl>
            <SourceLinks files={["src/modules/payments", m.payments.evidenceDocument]} />
          </Disclosure>
        </Section>

        {/* Evidence */}
        <Section id="evidence" eyebrow="Evidence" title="Every claim is held to a test">
          <p className="max-w-3xl text-muted">
            One command, <code className="rounded bg-surface-2 px-1 py-0.5 text-sm">npm run judge</code>, runs the typecheck, the lint and every
            automated test, then prints each claim below with a tick only if the tests it names ran and passed. A renamed or deleted
            test fails its claim instead of passing it silently.
          </p>
          <p className="mt-3 text-sm text-muted">
            Last recorded run: {m.lastVerified.judgeRun.result} ({m.lastVerified.judgeRun.date}, commit{" "}
            <code className="text-xs">{m.lastVerified.judgeRun.commit}</code>,{" "}
            <a href={source(m.lastVerified.judgeRun.source)} className="text-primary underline-offset-4 hover:underline">
              {m.lastVerified.judgeRun.source}
            </a>
            ).
          </p>
          <ul className="mt-6 divide-y divide-border rounded-card border border-border bg-surface">
            {m.evidence.claims.map((c) => (
              <li key={c.id}>
                <details className="group px-5 py-3.5">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-4 [&::-webkit-details-marker]:hidden">
                    <span className="text-sm font-medium">{c.claim}</span>
                    <ChevronDown className="mt-0.5 size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="mt-2 text-sm text-muted">{c.proof}</p>
                  <p className="mt-2 text-xs text-muted">
                    Checked by at least {c.min} passing test{c.min === 1 ? "" : "s"} in{" "}
                    {[...new Set(c.tests.map((t) => t.file))].map((f, i) => (
                      <span key={f}>
                        {i > 0 && ", "}
                        <a href={source(f)} className="text-primary underline-offset-4 hover:underline">
                          {f}
                        </a>
                      </span>
                    ))}
                    .
                  </p>
                </details>
              </li>
            ))}
            <li className="px-5 py-3.5">
              <p className="text-sm font-medium">{m.evidence.liveEvidence.claim}</p>
              <p className="mt-2 text-sm text-muted">{m.evidence.liveEvidence.proof}</p>
            </li>
          </ul>
          <Disclosure summary="Check it yourself">
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="font-semibold">On the live app</h3>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-muted">
                  {m.evidence.howToVerify.live.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
              <div>
                <h3 className="font-semibold">On your machine</h3>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-muted">
                  {m.evidence.howToVerify.local.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
            </div>
          </Disclosure>
        </Section>

        {/* Criteria */}
        {testers && <TestersSection f={testers} />}

        <Section id="criteria" eyebrow={m.hackathon.event.name} title="The judging criteria, one by one">
          <p className="max-w-3xl text-muted">
            The challenge: &ldquo;{m.hackathon.event.theme}&rdquo; Each criterion below quotes the organisers, then says what we built
            for it, where the evidence is and what it does not cover.
          </p>
          <div className="mt-6 space-y-3">
            {m.hackathon.criteria.map((c) => (
              <details key={c.id} className="group rounded-card border border-border bg-surface px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center gap-4 [&::-webkit-details-marker]:hidden">
                  <span className="font-display text-3xl font-semibold text-primary tabular">{c.weight}%</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{c.title}</span>
                    <span className="mt-0.5 block text-sm text-muted">&ldquo;{c.officialDescription}&rdquo;</span>
                  </span>
                  <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <div className="mt-4 space-y-4 text-sm">
                  <p>
                    <span className="font-semibold">Our approach. </span>
                    {c.approach}
                  </p>
                  <div className="grid gap-6 md:grid-cols-2">
                    <div>
                      <h3 className="font-semibold">What we built for it</h3>
                      <Bullets items={c.features} />
                    </div>
                    <div>
                      <h3 className="font-semibold">How to verify</h3>
                      <Bullets items={c.howToVerify} />
                    </div>
                  </div>
                  {c.claims.length > 0 && (
                    <div>
                      <h3 className="font-semibold">Evidence</h3>
                      <Bullets items={c.claims.map((id) => claimById.get(id)?.claim ?? id)} />
                    </div>
                  )}
                  <div>
                    <h3 className="font-semibold">Limits</h3>
                    <Bullets items={c.limitations} />
                  </div>
                </div>
              </details>
            ))}
          </div>
          <Disclosure summary="Eligibility and submission">
            <dl className="divide-y divide-border rounded-card border border-border text-sm">
              {m.hackathon.eligibility.map((e) => (
                <div key={e.requirement} className="grid gap-1 p-3 sm:grid-cols-[2fr_1fr_3fr] sm:gap-4">
                  <dt className="font-medium">{e.requirement}</dt>
                  <dd>
                    <Badge tone={e.status === "confirmed" ? "success" : "warning"}>{e.status}</Badge>
                  </dd>
                  <dd className="text-muted">{e.evidence}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-muted">
              Rules read on {m.hackathon.event.verifiedOn} from {m.hackathon.event.source}. Deadline: {m.hackathon.event.deadline}.
            </p>
          </Disclosure>
        </Section>

        {/* Pilot readiness: the short version. Every limitation is in docs/KNOWN_LIMITATIONS.md, linked below. */}
        <Section id="pilot" eyebrow="Where we are" title="Pilot readiness">
          <p className="max-w-3xl text-muted">
            Cadenro is deployed and works end to end with Novac sandbox payments; no real money has moved yet. Our next milestone is a
            controlled campus pilot with kitchens that agree to take part, measuring waiting time, food waste, order fulfilment and
            customer satisfaction.
          </p>
          <dl className="mt-6 divide-y divide-border rounded-card border border-border bg-surface text-sm">
            {[
              ["Payments", "Novac sandbox integration active. Live payments are not available to us yet; we will switch them on as soon as they are."],
              ["Validation", "Early feedback from students and a food seller. No pilot or structured interviews yet."],
              ["Next milestone", "Live merchant onboarding with Novac, then a campus pilot."],
            ].map(([k, v]) => (
              <div key={k} className="grid gap-1 p-4 sm:grid-cols-[1fr_3fr] sm:gap-4">
                <dt className="font-semibold">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm">
            <a href={source("docs/KNOWN_LIMITATIONS.md")} className="font-medium text-primary underline-offset-4 hover:underline" rel="noreferrer" target="_blank">
              View technical limitations
            </a>
          </p>
          <Disclosure summary="How we will measure impact">
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted">
              {m.impact.measurementPlan.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </Disclosure>
        </Section>

        {/* Next */}
        <Section id="next" eyebrow="What comes next" title="After the jam">
          <p className="max-w-3xl text-sm text-muted">None of this is built yet.</p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {m.future.map((f) => (
              <li key={f.title} className="rounded-card border border-border bg-surface p-4">
                <p className="flex items-center justify-between gap-3 font-semibold">
                  {f.title}
                  <Badge>{f.status}</Badge>
                </p>
                <p className="mt-1.5 text-sm text-muted">{f.detail}</p>
              </li>
            ))}
          </ul>
          <Disclosure summary="Business model (a hypothesis)">
            <p className="text-sm font-medium">{m.business.modelStatus}</p>
            <Bullets items={[...m.business.model, ...m.business.sustainability]} />
          </Disclosure>
        </Section>

        {/* Team */}
        <Section id="team" eyebrow="Team" title={m.team.name}>
          <p className="max-w-3xl text-lg leading-relaxed">{m.team.origin}</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {m.team.members.map((p) => (
              <li key={p.name} className="rounded-card border border-border bg-surface p-4">
                <p className="font-semibold">{p.name}</p>
                {p.role && <p className="mt-1 text-sm text-muted">{p.role}</p>}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted">
            Built for{" "}
            <a href={m.team.competition.url} className="underline underline-offset-4 hover:text-primary" rel="noreferrer" target="_blank">
              {m.team.competition.name}
            </a>
            , hosted by {m.team.competition.host}.
          </p>
        </Section>

        {/* Further reading */}
        <section aria-labelledby="read-more" className="mt-20 rounded-showcase border border-border bg-surface p-6 sm:p-8">
          <h2 id="read-more" className="text-xl font-semibold tracking-tight">
            Read further
          </h2>
          <ul className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
            {m.references.documents.slice(0, 11).map((d) => (
              <li key={d.path}>
                <a href={source(d.path)} className="font-medium text-primary underline-offset-4 hover:underline">
                  {d.path}
                </a>
                <span className="text-muted">: {d.what}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-xs text-muted">
            This page, <a href="/project.json" className="underline underline-offset-4">/project.json</a>,{" "}
            <a href="/llms.txt" className="underline underline-offset-4">/llms.txt</a> and the documents above are all built from one file,{" "}
            <a href={source("PROJECT_MANIFEST.json")} className="underline underline-offset-4">
              PROJECT_MANIFEST.json
            </a>
            , which a test checks against the code. Last checked {m.lastVerified.date}.
          </p>
        </section>
      </div>
    </article>
  );
}

function TestersSection({ f }: { f: PublicFeedback }) {
  const { YES, MAYBE, NO } = f.wouldUse;
  return (
    <Section id="testers" eyebrow="Testers" title="What testers said">
      <p className="max-w-3xl text-muted">
        From the public <Link href="/feedback" className="underline underline-offset-4 hover:text-primary">feedback form</Link>, by people
        outside the team who looked around or ordered on Cadenro while its payments run in Novac test mode. It is not a survey or a pilot:
        anyone can answer, and the team chooses which
        answers to show, only from people who agreed to be quoted.
      </p>
      <p className="mt-4 text-sm">
        <span className="font-semibold">
          {f.counted} {f.counted === 1 ? "answer" : "answers"} so far.
        </span>{" "}
        Would use Cadenro: {YES} yes, {MAYBE} maybe, {NO} no.
        {f.overall.average !== null && ` Overall rating ${f.overall.average} out of 5, from ${f.overall.count} ${f.overall.count === 1 ? "answer" : "answers"}.`}
      </p>
      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {f.quotes.map((q) => (
          <li key={q.id}>
            <TesterQuote q={q} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Section({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="mt-20 scroll-mt-24">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
      <h2 id={`${id}-h`} className="mt-2 text-3xl font-semibold tracking-tight">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group mt-6 rounded-card border border-border bg-surface/70 px-5 py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

function Bullets({ items }: { items: readonly string[] }) {
  return (
    <ul className="mt-2 space-y-1.5 text-sm text-muted">
      {items.map((i) => (
        <li key={i} className="flex gap-2">
          <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
          <span>{i}</span>
        </li>
      ))}
    </ul>
  );
}

function PainList({ title, items }: { title: string; items: ReadonlyArray<{ title: string; detail: string }> }) {
  return (
    <div className="rounded-card border border-border bg-surface p-5">
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-3 space-y-3">
        {items.map((x) => (
          <li key={x.title} className="text-sm">
            <span className="font-medium">{x.title}</span> <span className="text-muted">{x.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ValueCard({ title, items }: { title: string; items: readonly string[] }) {
  return (
    <div className="rounded-card border border-border bg-surface p-5">
      <h3 className="font-semibold">{title}</h3>
      <Bullets items={items} />
    </div>
  );
}

function SourceLinks({ files }: { files: readonly string[] }) {
  if (files.length === 0) return null;
  return (
    <p className="mt-3 text-xs text-muted">
      Source:{" "}
      {files.map((f, i) => (
        <span key={f}>
          {i > 0 && " · "}
          <a href={source(f)} className="text-primary underline-offset-4 hover:underline">
            {f}
          </a>
        </span>
      ))}
    </p>
  );
}

/** Three things can ask for a payment check; only Cadenro's own call to Novac can end one. */
function VerificationDiagram() {
  const triggers = ["The student returns from checkout", "A Novac webhook arrives (unsigned: a hint only)", "The background check runs"];
  const outcomes: Array<[string, string]> = [
    ["Everything matches", "Paid once: one ledger entry, the hold becomes the student's place"],
    ["Money does not match", "Recorded, and a support case opens; nothing is credited silently"],
    ["Pending or unreachable", "The order stays unpaid and Cadenro asks again later"],
  ];
  return (
    <figure className="mt-8">
      <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr_auto_1.3fr]">
        <ul className="space-y-2">
          {triggers.map((t) => (
            <li key={t} className="rounded-control border border-white/15 bg-white/5 px-3 py-2 text-sm text-white/85">
              {t}
            </li>
          ))}
        </ul>
        <ArrowRight className="mx-auto size-5 rotate-90 text-accent md:rotate-0" aria-hidden />
        <div className="rounded-control bg-accent px-4 py-3 text-center text-sm font-semibold text-ink">
          Cadenro asks Novac: reference, nonce, amount, currency, channel
        </div>
        <ArrowRight className="mx-auto size-5 rotate-90 text-accent md:rotate-0" aria-hidden />
        <ul className="space-y-2">
          {outcomes.map(([k, v]) => (
            <li key={k} className="rounded-control border border-white/15 bg-white/5 px-3 py-2 text-sm">
              <span className="font-semibold text-white">{k}.</span> <span className="text-white/75">{v}</span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="mt-4 text-xs text-white/60">
        Where this happens: <span className="font-mono">src/modules/payments/verify.ts</span>
      </figcaption>
    </figure>
  );
}

const SCENARIO_START = at("11:30");
const SCENARIO_END = at("13:00");
const scenarioPct = (ms: number) => `${(((ms - SCENARIO_START) / (SCENARIO_END - SCENARIO_START)) * 100).toFixed(2)}%`;
const SCENARIO_DUES = [...new Set([...SCENARIO.lunch.map((w) => w.due), SCENARIO.event.due])];

function ScenarioLanes({ plan, label }: { plan: Plan; label: string }) {
  const pct = scenarioPct;
  const start = SCENARIO_START;
  const dues = SCENARIO_DUES;
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">
        {label}{" "}
        <span className="font-normal text-muted">
          · {plan.summary.paidPortions} portions, {plan.batches.length} batches, {plan.summary.atRiskPortions === 0 ? "all on time" : `${plan.summary.atRiskPortions} at risk`}
        </span>
      </p>
      <div className="space-y-1.5">
        {SCENARIO.stations.map((station) => (
          <div key={station} className="grid grid-cols-[4rem_1fr] items-center gap-2 sm:grid-cols-[6rem_1fr]">
            <span className="text-xs text-muted">{station}</span>
            <div className="relative h-9 rounded-control bg-surface-2">
              {dues.map((d) => (
                <span key={d} className="absolute inset-y-0 border-l border-dashed border-faint" style={{ left: pct(at(d)) }} />
              ))}
              {plan.batches
                .filter((b) => b.stationName === station)
                .map((b) => {
                  const event = b.assignments.filter((a) => a.orderId === EVENT_ORDER_ID).reduce((s, a) => s + a.quantity, 0);
                  const tone = event === 0 ? "bg-primary text-white" : event === b.quantity ? "bg-accent text-ink" : "bg-primary text-white";
                  return (
                    <span
                      key={b.id}
                      className={cn("absolute inset-y-1 grid place-items-center rounded-[8px] text-xs font-semibold tabular", tone)}
                      style={{ left: pct(b.startAt), width: pct(start + (b.endAt - b.startAt)) }}
                      title={`${b.quantity} portions, ${fmt(b.startAt)}–${fmt(b.endAt)}`}
                    >
                      {b.quantity}
                    </span>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The manifest's hypothetical scenario, drawn from the real planner's output on its inputs. */
function ScenarioFigure({ scenario }: { scenario: ReturnType<typeof runScenario> }) {
  const pct = scenarioPct;
  const dues = SCENARIO_DUES;
  const ticks = ["11:30", "12:00", "12:30", "13:00"];

  return (
    <figure className="mt-6 rounded-showcase border border-border bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Hypothetical example</p>
        <span className="flex flex-wrap gap-3 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-sm bg-primary" /> Lunch orders
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-sm bg-accent" /> Event
          </span>
        </span>
      </div>
      <p className="mt-3 text-sm text-muted">{m.solution.mealsAndCateringTogether.illustrativeScenario.replace(/^Hypothetical example\.\s*/, "")}</p>
      <div className="mt-6 space-y-6" aria-hidden>
        <ScenarioLanes plan={scenario.withoutEvent} label="Without the event" />
        <ScenarioLanes plan={scenario.withEvent} label="With the 30-portion event" />
        <div className="grid grid-cols-[4rem_1fr] gap-2 sm:grid-cols-[6rem_1fr]">
          <span />
          <div className="relative h-4 text-[11px] text-muted tabular">
            {ticks.map((t) => (
              <span key={t} className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full" style={{ left: pct(at(t)) }}>
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-5 text-sm">
        <summary className="cursor-pointer font-medium text-primary">The plan as a list</summary>
        <ul className="mt-2 space-y-1 text-muted">
          {scenario.withEvent.batches.map((b) => {
            const event = b.assignments.filter((a) => a.orderId === EVENT_ORDER_ID).reduce((s, a) => s + a.quantity, 0);
            return (
              <li key={b.id} className="tabular">
                {b.stationName}: {fmt(b.startAt)} to {fmt(b.endAt)}, {b.quantity} portions of {b.itemName}
                {event > 0 ? (event === b.quantity ? " for the event" : `, ${event} of them for the event`) : " for lunch orders"}; must finish by {fmt(b.deadline)}
              </li>
            );
          })}
        </ul>
      </details>
      <figcaption className="mt-4 text-xs text-muted">
        Drawn from the output of Cadenro&apos;s planner ({scenario.withEvent.algorithmVersion}) on these made-up inputs: {SCENARIO.batchCapacity}-portion batches, {SCENARIO.prepMinutes} minutes each,
        a {SCENARIO.packingBufferMinutes}-minute packing buffer, pickups due at {dues.join(", ")}. Verdict of the kitchen&apos;s capacity rule:{" "}
        <span className="font-semibold text-ink">{scenario.fits ? "the event fits" : "the event does not fit"}</span>. Plan fingerprint{" "}
        <span className="font-mono text-[11px]">{scenario.withEvent.inputHash}</span>.
      </figcaption>
    </figure>
  );
}
