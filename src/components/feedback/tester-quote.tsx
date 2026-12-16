import { Stars } from "@/components/reviews/stars";
import type { PublicQuote } from "@/modules/feedback";
import { FEEDBACK_ROLES } from "@/modules/feedback/options";

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });

/**
 * One published feedback answer: the author's overall stars, their words, and first name, role and date. Shared by the
 * homepage and /project so both show a quote the same way. Server-rendered; adds no script.
 */
export function TesterQuote({ q }: { q: PublicQuote }) {
  return (
    <figure className="flex h-full flex-col rounded-card border border-border bg-surface p-5">
      {q.overall !== null && <Stars value={q.overall} className="mb-3" />}
      <blockquote className="space-y-2 text-sm leading-relaxed">
        {q.liked && <p>“{q.liked}”</p>}
        {q.improve && (
          <p className="text-muted">
            <span className="font-medium text-ink">What they would change: </span>“{q.improve}”
          </p>
        )}
      </blockquote>
      <figcaption className="mt-auto pt-3 text-xs text-muted">
        {q.firstName ?? "A tester"}, {FEEDBACK_ROLES[q.role]} · {longDate(q.createdAt)}
      </figcaption>
    </figure>
  );
}
