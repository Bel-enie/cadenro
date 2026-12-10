"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signInAction, signUpAction, type AuthState } from "@/app/auth/actions";
import { Button, Field, inputClass, Notice } from "@/components/ui";

export function SignInForm({ next, prefill }: { next: string; prefill?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signInAction, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email ?? prefill ?? ""} className={inputClass} />
      </Field>
      <Field label="Password" htmlFor="password" error={state.fieldErrors?.password}>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-center text-sm text-muted">
        New here?{" "}
        <Link href={`/auth/sign-up?next=${encodeURIComponent(next)}`} className="text-primary underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignUpForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUpAction, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      <Field label="Your name" htmlFor="displayName" error={state.fieldErrors?.displayName} hint="Vendors see only your first name at pickup.">
        <input id="displayName" name="displayName" autoComplete="name" required className={inputClass} />
      </Field>
      <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email ?? ""} className={inputClass} />
      </Field>
      <Field label="Password" htmlFor="password" error={state.fieldErrors?.password} hint="At least 10 characters.">
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} className={inputClass} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href={`/auth/sign-in?next=${encodeURIComponent(next)}`} className="text-primary underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
