"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";

/** Submit button for server-action forms: disabled with a spinner and a present-tense label while the request runs. */
export function SubmitButton({
  children,
  pendingLabel,
  className,
  title,
}: {
  children: ReactNode;
  pendingLabel: string;
  className?: string;
  title?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={className}
      title={title}
    >
      {pending ? (
        <>
          <LoaderCircle aria-hidden className="size-4 animate-spin" />{" "}
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
