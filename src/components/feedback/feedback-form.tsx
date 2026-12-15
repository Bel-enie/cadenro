"use client";

import { useState } from "react";
import { CheckCircle2, Star } from "lucide-react";
import { api, isApiError } from "@/lib/client-api";
import { Button, Card, cn, inputClass, Notice, textareaClass } from "@/components/ui";
import {
  COMMENT_MAX,
  CONTACT_MAX,
  FEEDBACK_ROLES,
  FOOD_FREQUENCY,
  LEFTOVERS,
  NAME_MAX,
  PLANNING_MAX,
  RATING_LABELS,
  SOLD_OUT,
  TRIED,
  USUAL_WAIT,
  wouldUseQuestion,
  YES_MAYBE_NO,
  type FeedbackRole,
} from "@/modules/feedback/options";

function Optional() {
  return <span className="font-normal text-muted"> (optional)</span>;
}

/** A row of pill-shaped radio buttons: one tap to answer, and keyboard-friendly because they are real radios. */
function Choices({
  name,
  legend,
  options,
  value,
  onChange,
  optional = false,
}: {
  name: string;
  legend: string;
  options: Record<string, string>;
  value: string;
  onChange: (v: string) => void;
  optional?: boolean;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink">
        {legend}
        {optional && <Optional />}
      </legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {Object.entries(options).map(([key, label]) => (
          <label
            key={key}
            className={cn(
              "cursor-pointer rounded-full border px-4 py-2.5 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
              value === key ? "border-primary bg-primary text-white" : "border-border bg-surface text-ink hover:bg-surface-2",
            )}
          >
            <input type="radio" name={name} value={key} checked={value === key} onChange={() => onChange(key)} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** 1 to 5 stars as a radio group. */
function Stars({ name, legend, value, onChange, optional = false }: { name: string; legend: string; value: number; onChange: (v: number) => void; optional?: boolean }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink">
        {legend}
        {optional && <Optional />}
      </legend>
      <div className="mt-1 flex items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            className="cursor-pointer rounded-control p-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary"
            onMouseEnter={() => setHover(n)}
          >
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" />
            <span className="sr-only">{`${n} star${n === 1 ? "" : "s"}: ${RATING_LABELS[n]}`}</span>
            <Star aria-hidden className={`size-8 transition-colors ${n <= shown ? "fill-accent text-accent-dark" : "text-accent-dark/35"}`} />
          </label>
        ))}
        <span className="ml-2 text-sm font-medium text-muted" aria-hidden>
          {shown ? RATING_LABELS[shown] : ""}
        </span>
      </div>
    </fieldset>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card as="section" className="p-5 sm:p-6">
      <h2 className="font-semibold text-ink">{title}</h2>
      <div className="mt-4 space-y-6">{children}</div>
    </Card>
  );
}

/**
 * The public feedback form. Questions adapt to who is answering: students get the campus-queue questions,
 * kitchens get the how-much-to-cook questions. Only the answers that apply are sent.
 */
export function FeedbackForm() {
  const [role, setRole] = useState<FeedbackRole | "">("");
  const [tried, setTried] = useState("");
  const [overall, setOverall] = useState(0);
  const [ease, setEase] = useState(0);
  const [trust, setTrust] = useState(0);
  const [wouldUse, setWouldUse] = useState("");
  const [foodFrequency, setFoodFrequency] = useState("");
  const [usualWait, setUsualWait] = useState("");
  const [soldOut, setSoldOut] = useState("");
  const [kitchenPlanning, setKitchenPlanning] = useState("");
  const [kitchenLeftovers, setKitchenLeftovers] = useState("");
  const [preordersHelp, setPreordersHelp] = useState("");
  const [liked, setLiked] = useState("");
  const [improve, setImprove] = useState("");
  const [firstName, setFirstName] = useState("");
  const [contact, setContact] = useState("");
  const [quoteConsent, setQuoteConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const student = role === "STUDENT";
  const kitchen = role === "KITCHEN";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const missing = !role
      ? "Tell us who you are."
      : !tried
        ? "Tell us whether you tried Cadenro."
        : !overall
          ? "Give Cadenro an overall rating."
          : !wouldUse
            ? "Tell us whether you would use Cadenro."
            : null;
    if (missing) {
      setError(missing);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api("/api/v1/feedback", {
        method: "POST",
        json: {
          role,
          tried,
          overall,
          ease: ease || null,
          trust: trust || null,
          wouldUse,
          ...(student ? { foodFrequency, usualWait, soldOut } : {}),
          ...(kitchen ? { kitchenPlanning, kitchenLeftovers, preordersHelp } : {}),
          liked,
          improve,
          firstName,
          contact,
          quoteConsent,
          website,
        },
      });
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(isApiError(err) ? err.message : "Could not send your feedback. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Card className="p-6 text-center sm:p-8" as="section">
        <CheckCircle2 className="mx-auto size-10 text-success" aria-hidden />
        <h2 className="mt-3 text-xl font-semibold text-ink">Thank you. Your feedback reached the Cadenro team.</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">Every answer is read. If you left an email or phone number, we may get in touch to ask a follow-up question.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button href="/marketplace">Browse meals</Button>
          <Button href="/" variant="secondary">
            Back to Cadenro
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
      <Section title="About you">
        <Choices name="role" legend="Who are you?" options={FEEDBACK_ROLES} value={role} onChange={(v) => setRole(v as FeedbackRole)} />
        <Choices name="tried" legend="Did you try Cadenro?" options={TRIED} value={tried} onChange={setTried} />
      </Section>

      <Section title="What you think">
        <Stars name="overall" legend="Overall, how good is Cadenro?" value={overall} onChange={setOverall} />
        <Stars name="ease" legend="How easy was it to use?" value={ease} onChange={setEase} optional />
        <Stars name="trust" legend="How much would you trust Cadenro with paying ahead for food?" value={trust} onChange={setTrust} optional />
        <Choices name="wouldUse" legend={wouldUseQuestion(role || null)} options={YES_MAYBE_NO} value={wouldUse} onChange={setWouldUse} />
      </Section>

      {student && (
        <Section title="Food on campus">
          <Choices name="foodFrequency" legend="How often do you buy food on campus?" options={FOOD_FREQUENCY} value={foodFrequency} onChange={setFoodFrequency} optional />
          <Choices name="usualWait" legend="At busy times, how long do you usually wait to get your food?" options={USUAL_WAIT} value={usualWait} onChange={setUsualWait} optional />
          <Choices name="soldOut" legend="Have you reached a food spot and found the meal you wanted already sold out?" options={SOLD_OUT} value={soldOut} onChange={setSoldOut} optional />
        </Section>
      )}

      {kitchen && (
        <Section title="Your kitchen">
          <div>
            <label htmlFor="fb-planning" className="text-sm font-medium text-ink">
              How do you decide how much food to cook each day?
              <Optional />
            </label>
            <textarea id="fb-planning" className={`${textareaClass} mt-2`} rows={3} maxLength={PLANNING_MAX} value={kitchenPlanning} onChange={(e) => setKitchenPlanning(e.target.value)} placeholder="Yesterday's sales, experience, a fixed amount…" />
          </div>
          <Choices name="kitchenLeftovers" legend="How often is food left unsold when you close?" options={LEFTOVERS} value={kitchenLeftovers} onChange={setKitchenLeftovers} optional />
          <Choices name="preordersHelp" legend="Would orders paid in advance help you plan how much to cook?" options={YES_MAYBE_NO} value={preordersHelp} onChange={setPreordersHelp} optional />
        </Section>
      )}

      <Section title="In your own words">
        <div>
          <label htmlFor="fb-liked" className="text-sm font-medium text-ink">
            What did you like most?
            <Optional />
          </label>
          <textarea id="fb-liked" className={`${textareaClass} mt-2`} rows={3} maxLength={COMMENT_MAX} value={liked} onChange={(e) => setLiked(e.target.value)} />
        </div>
        <div>
          <label htmlFor="fb-improve" className="text-sm font-medium text-ink">
            What should we fix or improve?
            <Optional />
          </label>
          <textarea id="fb-improve" className={`${textareaClass} mt-2`} rows={3} maxLength={COMMENT_MAX} value={improve} onChange={(e) => setImprove(e.target.value)} placeholder="Anything confusing, slow or missing. Be as critical as you like." />
        </div>
      </Section>

      <Section title="About quoting you">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="fb-name" className="text-sm font-medium text-ink">
              First name
              <Optional />
            </label>
            <input id="fb-name" className={`${inputClass} mt-2`} maxLength={NAME_MAX} autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </div>
          <div>
            <label htmlFor="fb-contact" className="text-sm font-medium text-ink">
              Email or phone
              <Optional />
            </label>
            <input id="fb-contact" className={`${inputClass} mt-2`} maxLength={CONTACT_MAX} autoComplete="email" value={contact} onChange={(e) => setContact(e.target.value)} />
            <p className="mt-1 text-xs text-muted">Only the Cadenro team sees this, to ask a follow-up question. It is never published.</p>
          </div>
        </div>
        <label className="flex items-start gap-3 text-sm text-ink">
          <input type="checkbox" checked={quoteConsent} onChange={(e) => setQuoteConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-primary" />
          <span>You may quote my first name and my comments on the Cadenro website and in our Builders Jam submission.</span>
        </label>
      </Section>

      {/* Hidden from people; bots that fill every field give themselves away. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Leave this empty
          <input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>

      {error && <Notice tone="danger">{error}</Notice>}
      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={busy}>
        {busy ? "Sending…" : "Send feedback"}
      </Button>
    </form>
  );
}
