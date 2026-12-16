import type { Metadata } from "next";
import { setFeedbackNameAction, setFeedbackPublishedAction, setFeedbackStatusAction } from "@/app/admin/actions";
import { Flash } from "@/components/flash";
import { Badge, Button, buttonClass, Card, EmptyState, inputClass, Notice, PageHeader, Stat, TimeWAT } from "@/components/ui";
import { requireContext } from "@/lib/session";
import { feedbackSummary, listFeedback, type Average, type FeedbackRow } from "@/modules/feedback";
import {
  DEVICES,
  FEEDBACK_ROLES,
  FEEDBACK_STATUS,
  FOOD_FREQUENCY,
  LEFTOVERS,
  SOLD_OUT,
  TRIED,
  USUAL_WAIT,
  YES_MAYBE_NO,
  type FeedbackStatus,
} from "@/modules/feedback/options";

export const metadata: Metadata = { title: "Feedback" };

const pct = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "–");
const stars = (a: Average) => (a.average === null ? "–" : `${a.average} / 5`);

/** Counts for one question, with a bar per answer drawn to scale from the real counts. */
function Breakdown({ title, options, counts }: { title: string; options: Record<string, string>; counts: Record<string, number> }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return (
    <Card className="p-4">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="text-xs text-muted">{total} answered</p>
      <ul className="mt-3 space-y-2">
        {Object.entries(options).map(([key, label]) => {
          const n = counts[key] ?? 0;
          return (
            <li key={key} className="text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-ink">{label}</span>
                <span className="tabular text-muted">
                  {n} · {pct(n, total)}
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-surface-2" aria-hidden>
                <div className="h-1.5 rounded-full bg-primary" style={{ width: total ? `${(n / total) * 100}%` : 0 }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

const statusTone: Record<FeedbackStatus, "success" | "info" | "neutral"> = { COUNTED: "success", TEAM: "info", EXCLUDED: "neutral" };

function Answer({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <p className="text-sm">
      <span className="text-muted">{label}: </span>
      <span className="text-ink">{value}</span>
    </p>
  );
}

function ResponseCard({ r, canManage }: { r: FeedbackRow; canManage: boolean }) {
  return (
    <Card as="li" className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={statusTone[r.status]}>{FEEDBACK_STATUS[r.status]}</Badge>
        <Badge>{FEEDBACK_ROLES[r.role]}</Badge>
        {r.verifiedOrder ? (
          <Badge tone="success">Placed a verified test order</Badge>
        ) : r.sampleAccount ? (
          <Badge>Shared sample account</Badge>
        ) : r.signedIn ? (
          <Badge tone="info">Signed in</Badge>
        ) : null}
        {r.quoteConsent && <Badge tone="info">May be quoted</Badge>}
        {r.published && <Badge tone="success">On /project</Badge>}
        <span className="ml-auto text-xs text-muted">
          <TimeWAT iso={r.createdAt} withDate /> · {DEVICES[r.device]}
        </span>
      </div>
      <div className="mt-3 grid gap-1 sm:grid-cols-2">
        <Answer label="Tried Cadenro" value={TRIED[r.tried]} />
        <Answer label="Overall" value={`${r.overall} / 5`} />
        <Answer label="Ease of use" value={r.ease ? `${r.ease} / 5` : null} />
        <Answer label="Trust paying ahead" value={r.trust ? `${r.trust} / 5` : null} />
        <Answer label="Would use it" value={YES_MAYBE_NO[r.wouldUse]} />
        <Answer label="Buys food on campus" value={r.foodFrequency && FOOD_FREQUENCY[r.foodFrequency]} />
        <Answer label="Usual wait" value={r.usualWait && USUAL_WAIT[r.usualWait]} />
        <Answer label="Meal sold out" value={r.soldOut && SOLD_OUT[r.soldOut]} />
        <Answer label="Food left unsold" value={r.kitchenLeftovers && LEFTOVERS[r.kitchenLeftovers]} />
        <Answer label="Paid pre-orders would help" value={r.preordersHelp && YES_MAYBE_NO[r.preordersHelp]} />
      </div>
      <div className="mt-2 space-y-1">
        <Answer label="How they decide how much to cook" value={r.kitchenPlanning} />
        <Answer label="Liked" value={r.liked} />
        <Answer label="Improve" value={r.improve} />
        <Answer label="Name" value={r.firstName} />
        <Answer label="Contact (private)" value={r.contact} />
      </div>
      {canManage && (
        <div className="mt-3 flex flex-wrap gap-2">
          {(Object.keys(FEEDBACK_STATUS) as FeedbackStatus[])
            .filter((s) => s !== r.status)
            .map((s) => (
              <form key={s} action={setFeedbackStatusAction}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="status" value={s} />
                <Button type="submit" size="sm" variant="secondary">
                  Mark as {FEEDBACK_STATUS[s].toLowerCase()}
                </Button>
              </form>
            ))}
          {(r.published || (r.status === "COUNTED" && r.quoteConsent && (r.liked || r.improve))) && (
            <form action={setFeedbackPublishedAction}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="publish" value={r.published ? "no" : "yes"} />
              <Button type="submit" size="sm" variant={r.published ? "secondary" : "primary"}>
                {r.published ? "Take off /project" : "Show on /project"}
              </Button>
            </form>
          )}
          <details className="w-full text-sm">
            <summary className="cursor-pointer text-muted hover:text-ink">Correct the name</summary>
            <form action={setFeedbackNameAction} className="mt-2 flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={r.id} />
              <label className="grid gap-1">
                <span className="text-xs text-muted">Name to show (only the first word appears on the site)</span>
                <input
                  name="name"
                  defaultValue={r.firstName ?? ""}
                  required
                  maxLength={40}
                  className={`${inputClass} sm:w-64`}
                />
              </label>
              <Button type="submit" size="sm" variant="secondary">
                Save name
              </Button>
            </form>
            <p className="mt-1 text-xs text-muted">Only after checking with the person. The change is recorded in the audit log.</p>
          </details>
        </div>
      )}
    </Card>
  );
}

export default async function AdminFeedbackPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireContext("/admin/feedback");
  const [summary, { access, rows }] = await Promise.all([feedbackSummary(ctx.user.id), listFeedback(ctx.user.id)]);
  const counted = summary.totals.COUNTED;
  const full = access === "FULL";
  return (
    <div>
      <PageHeader
        title="Feedback"
        lead="Answers sent through the public form at /feedback. Totals count only responses marked Counted: mark the team's own answers as Team member and junk as Excluded. Nothing is deleted. Show on /project puts an answer on the public project page; only a Counted answer with a comment and quoting consent can be shown, and only the author's first name appears."
        actions={
          <>
            <Button href="/feedback" variant="secondary" size="sm">
              Open the form
            </Button>
            {full && (
              <a href="/api/v1/admin/feedback.csv" className={buttonClass("secondary", "sm")} download>
                Download CSV
              </a>
            )}
          </>
        }
      />
      <Flash ok={sp.ok} error={sp.error} />
      {!full && (
        <Notice tone="info" className="mb-4" title="You are signed in with a sample account">
          Sample accounts are public, so you see the totals and only the responses whose authors agreed to be quoted, without contact details. Only the Cadenro team&apos;s own staff accounts can see every response, mark responses or download them.
        </Notice>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Counted responses" value={counted} hint={`${summary.totals.TEAM} team, ${summary.totals.EXCLUDED} excluded`} />
        <Stat label="Overall rating" value={stars(summary.ratings.overall)} hint={`${summary.ratings.overall.count} rated`} />
        <Stat label="Would use it" value={`${summary.wouldUse.YES} yes`} hint={`${summary.wouldUse.MAYBE} maybe, ${summary.wouldUse.NO} no`} />
        <Stat label="Placed a verified test order" value={summary.verifiedOrder} hint={`With their own account. ${summary.signedIn} were signed in (${summary.sampleAccount} with a shared sample account) · ${summary.quotable} may be quoted`} />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Stat label="Ease of use" value={stars(summary.ratings.ease)} hint={`${summary.ratings.ease.count} rated`} />
        <Stat label="Trust paying ahead" value={stars(summary.ratings.trust)} hint={`${summary.ratings.trust.count} rated`} />
      </div>

      <h2 className="mt-8 text-lg font-semibold">Answers (counted responses)</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Breakdown title="Who answered" options={FEEDBACK_ROLES} counts={summary.byRole} />
        <Breakdown title="Did they try Cadenro" options={TRIED} counts={summary.tried} />
        <Breakdown title="Would use it" options={YES_MAYBE_NO} counts={summary.wouldUse} />
        <Breakdown title="Students: how often they buy food on campus" options={FOOD_FREQUENCY} counts={summary.foodFrequency} />
        <Breakdown title="Students: usual wait at busy times" options={USUAL_WAIT} counts={summary.usualWait} />
        <Breakdown title="Students: found their meal sold out" options={SOLD_OUT} counts={summary.soldOut} />
        <Breakdown title="Kitchens: food left unsold at closing" options={LEFTOVERS} counts={summary.kitchenLeftovers} />
        <Breakdown title="Kitchens: paid pre-orders would help" options={YES_MAYBE_NO} counts={summary.preordersHelp} />
        <Breakdown title="Device" options={DEVICES} counts={summary.devices} />
      </div>

      <h2 className="mt-8 text-lg font-semibold">{full ? "Every response" : "Responses people agreed to have quoted"}</h2>
      {rows.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            title={full ? "No feedback yet" : "Nothing to show yet"}
            body={full ? "Responses appear here as soon as someone sends the form at /feedback." : "No one who sent feedback has agreed to be quoted yet."}
            action={<Button href="/feedback">Open the form</Button>}
          />
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((r) => (
            <ResponseCard key={r.id} r={r} canManage={full} />
          ))}
        </ul>
      )}
    </div>
  );
}
