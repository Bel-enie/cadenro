"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { api, isApiError } from "@/lib/client-api";
import { Button, Card, Notice, textareaClass } from "@/components/ui";

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"] as const;

/** Star rating (a radio group, so it works with the keyboard) and an optional comment for a collected order. */
export function ReviewForm({ orderId, vendorName }: { orderId: string; vendorName: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shown = hover || rating;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) {
      setError("Choose a rating from 1 to 5 stars.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api(`/api/v1/orders/${orderId}/review`, { method: "POST", json: { rating, comment } });
      router.refresh();
    } catch (err) {
      setError(isApiError(err) ? err.message : "Could not send your review.");
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <form onSubmit={(e) => void submit(e)}>
        <h2 className="font-semibold">How was your food?</h2>
        <p className="mt-1 text-sm text-muted">Rate {vendorName}. Your first name, rating and comment appear on the kitchen&apos;s page.</p>
        <fieldset className="mt-4">
          <legend className="sr-only">Rating</legend>
          <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="cursor-pointer rounded-control p-0.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary" onMouseEnter={() => setHover(n)}>
                <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
                <span className="sr-only">{`${n} star${n === 1 ? "" : "s"}: ${LABELS[n]}`}</span>
                <Star aria-hidden className={`size-8 transition-colors ${n <= shown ? "fill-accent text-accent-dark" : "text-accent-dark/35"}`} />
              </label>
            ))}
            <span className="ml-2 text-sm font-medium text-muted" aria-hidden>{shown ? LABELS[shown] : ""}</span>
          </div>
        </fieldset>
        <label htmlFor="review-comment" className="mt-4 block text-sm font-medium">
          Comment <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id="review-comment" className={`${textareaClass} mt-1`} rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Was it hot, on time, worth it?" />
        {error && (
          <Notice tone="danger" className="mt-3">
            {error}
          </Notice>
        )}
        <Button type="submit" size="sm" className="mt-4" disabled={busy}>
          {busy ? "Sending…" : "Post review"}
        </Button>
      </form>
    </Card>
  );
}
