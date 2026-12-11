"use client";

import {
  useActionState,
  useRef,
  useState,
  type ComponentPropsWithRef,
} from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChefHat,
  Eye,
  EyeOff,
  GraduationCap,
  Headset,
  LoaderCircle,
  LockKeyhole,
  Mail,
  QrCode,
  Sparkles,
  UserRound,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { signInAction, signUpAction, type AuthState } from "@/app/auth/actions";
import {
  Button,
  cn,
  DemoLabel,
  Field,
  inputClass,
  Notice,
} from "@/components/ui";

const fieldInput = "h-12 pl-11";

function IconInput({
  icon: Icon,
  invalid,
  className,
  ...props
}: { icon: LucideIcon; invalid?: boolean } & ComponentPropsWithRef<"input">) {
  return (
    <div className="relative">
      <Icon
        aria-hidden
        className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-faint"
      />
      <input
        {...props}
        aria-invalid={invalid || undefined}
        className={cn(
          inputClass,
          fieldInput,
          invalid && "border-danger",
          className,
        )}
      />
    </div>
  );
}

function PasswordInput({
  invalid,
  ...props
}: { invalid?: boolean } & Omit<ComponentPropsWithRef<"input">, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <LockKeyhole
        aria-hidden
        className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-faint"
      />
      <input
        {...props}
        type={shown ? "text" : "password"}
        aria-invalid={invalid || undefined}
        className={cn(
          inputClass,
          fieldInput,
          "pr-12",
          invalid && "border-danger",
        )}
      />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label="Show password"
        aria-pressed={shown}
        aria-controls={props.id}
        className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
      >
        {shown ? (
          <EyeOff aria-hidden className="size-[18px]" />
        ) : (
          <Eye aria-hidden className="size-[18px]" />
        )}
      </button>
    </div>
  );
}

function SubmitButton({
  pending,
  idle,
  busy,
  icon: Icon,
}: {
  pending: boolean;
  idle: string;
  busy: string;
  icon: LucideIcon;
}) {
  return (
    <Button type="submit" size="lg" disabled={pending} className="w-full">
      {pending ? (
        <LoaderCircle aria-hidden className="size-5 animate-spin" />
      ) : null}
      {pending ? busy : idle}
      {pending ? null : <Icon aria-hidden className="size-5" />}
    </Button>
  );
}

/** Google's standard four-colour "G", as used on Google's own sign-in buttons. */
function GoogleG({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden
      focusable="false"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export interface GoogleOption {
  /** False when this deployment has no Google OAuth client; the button then explains instead of acting. */
  enabled: boolean;
  href: string;
}

const googleButtonClass =
  "flex h-12 w-full items-center justify-center gap-3 rounded-control border border-ink/15 bg-surface px-4 text-[15px] font-semibold text-ink shadow-[0_1px_2px_rgb(43_26_16/0.06)] transition-[background-color,border-color,box-shadow,transform] duration-(--motion-fast) ease-out-soft";

/** "Continue with Google" (a plain link: the server route starts the OpenID Connect flow) plus the email divider. */
function GoogleSignIn({ google }: { google: GoogleOption }) {
  const [leaving, setLeaving] = useState(false);
  return (
    <div>
      {google.enabled ? (
        <a
          href={google.href}
          onClick={() => setLeaving(true)}
          aria-busy={leaving || undefined}
          className={cn(
            googleButtonClass,
            "hover:border-ink/25 hover:bg-surface-2/60 hover:shadow-sm active:scale-[0.98]",
            leaving && "pointer-events-none opacity-80",
          )}
        >
          {leaving ? (
            <LoaderCircle
              aria-hidden
              className="size-5 animate-spin text-muted"
            />
          ) : (
            <GoogleG />
          )}
          {leaving ? "Opening Google…" : "Continue with Google"}
        </a>
      ) : (
        <>
          <button
            type="button"
            disabled
            aria-describedby="google-off"
            className={cn(googleButtonClass, "cursor-not-allowed opacity-60")}
          >
            <GoogleG />
            Continue with Google
          </button>
          <p id="google-off" className="mt-1.5 text-center text-xs text-muted">
            Google sign-in isn’t switched on for this site yet. Use email below.
          </p>
        </>
      )}
      <div className="my-6 flex items-center gap-4" role="separator">
        <span aria-hidden className="h-px flex-1 bg-border" />
        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
          or with email
        </span>
        <span aria-hidden className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}

export interface SampleAccount {
  key: string;
  email: string;
  password: string;
}

const SAMPLE_ROLES: Record<
  string,
  { label: string; detail: string; icon: LucideIcon }
> = {
  student: {
    label: "Student",
    detail: "Order and collect",
    icon: GraduationCap,
  },
  student2: {
    label: "Second student",
    detail: "A separate buyer",
    icon: UserRound,
  },
  owner: {
    label: "Kitchen owner",
    detail: "Plan, menu, payouts",
    icon: ChefHat,
  },
  kitchen: {
    label: "Kitchen staff",
    detail: "Prep board",
    icon: UtensilsCrossed,
  },
  pickup: { label: "Pickup desk", detail: "Scan pickup codes", icon: QrCode },
  admin: { label: "Support", detail: "Cases and audit", icon: Headset },
};

export function SignInForm({
  next,
  prefill,
  samples,
  google,
  notice,
}: {
  next: string;
  prefill?: string;
  samples?: SampleAccount[];
  google: GoogleOption;
  /** A message carried back from the Google flow (cancelled, already registered, …). */
  notice?: string;
}) {
  const [state, action, pending] = useActionState<AuthState, FormData>(
    signInAction,
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  function signInWithSample(a: SampleAccount) {
    if (!emailRef.current || !passwordRef.current || !formRef.current) return;
    emailRef.current.value = a.email;
    passwordRef.current.value = a.password;
    formRef.current.requestSubmit();
  }

  return (
    <>
      {notice && !state.error && (
        <Notice tone="warning" className="mb-5">
          {notice}
        </Notice>
      )}
      <GoogleSignIn google={google} />
      <form ref={formRef} action={action} className="space-y-4" noValidate>
        <input type="hidden" name="next" value={next} />
        {state.error && <Notice tone="danger">{state.error}</Notice>}
        <Field
          label="Email address"
          htmlFor="email"
          error={state.fieldErrors?.email}
        >
          <IconInput
            ref={emailRef}
            icon={Mail}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            defaultValue={state.email ?? prefill ?? ""}
            invalid={!!state.fieldErrors?.email}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          error={state.fieldErrors?.password}
        >
          <PasswordInput
            ref={passwordRef}
            id="password"
            name="password"
            autoComplete="current-password"
            placeholder="Your password"
            required
            invalid={!!state.fieldErrors?.password}
          />
        </Field>
        <div className="pt-1">
          <SubmitButton
            pending={pending}
            idle="Sign in"
            busy="Signing in…"
            icon={ArrowRight}
          />
        </div>
      </form>

      {samples && samples.length > 0 && (
        <section
          aria-labelledby="sample-accounts"
          className="mt-7 rounded-card border border-warning/30 bg-warning-bg/60 p-4"
        >
          <h2
            id="sample-accounts"
            className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink"
          >
            <Sparkles aria-hidden className="size-4 text-warning" />
            Explore with a sample account
            <DemoLabel>Sample mode</DemoLabel>
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            These accounts exist only in sample mode, where the kitchens are
            fictional and nothing is a real order, which is why their passwords
            can be shown. Pick one to sign in as that role.
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {samples.map((a) => {
              const role = SAMPLE_ROLES[a.key] ?? {
                label: a.key,
                detail: a.email,
                icon: UserRound,
              };
              const Icon = role.icon;
              return (
                <li key={a.key}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => signInWithSample(a)}
                    className="flex h-full w-full items-start gap-2.5 rounded-control border border-border bg-surface px-3 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-primary-soft/40 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Icon
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-primary"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-tight text-ink">
                        {role.label}
                      </span>
                      <span className="mt-0.5 block text-xs leading-tight text-muted">
                        {role.detail}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <details className="mt-3 text-xs">
            <summary className="cursor-pointer font-medium text-muted hover:text-ink">
              Show sample emails and passwords
            </summary>
            <ul className="mt-2 space-y-1 break-all font-mono text-[11px] text-ink">
              {samples.map((a) => (
                <li key={a.key}>
                  <span className="text-muted">{a.key}:</span> {a.email} /{" "}
                  {a.password}
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}
    </>
  );
}

export function SignUpForm({
  next,
  google,
  notice,
  prefillEmail,
}: {
  next: string;
  google: GoogleOption;
  notice?: string;
  /** Email typed into the footer's sign-up box, carried over so it need not be typed twice. */
  prefillEmail?: string;
}) {
  const [state, action, pending] = useActionState<AuthState, FormData>(
    signUpAction,
    {},
  );
  const fe = state.fieldErrors ?? {};
  return (
    <>
      {notice && !state.error && (
        <Notice tone="warning" className="mb-5">
          {notice}
        </Notice>
      )}
      <GoogleSignIn google={google} />
      <form action={action} className="space-y-4" noValidate>
        <input type="hidden" name="next" value={next} />
        {state.error && <Notice tone="danger">{state.error}</Notice>}
        <Field
          label="Full name"
          htmlFor="displayName"
          error={fe.displayName}
          hint="Kitchens see only your first name at pickup."
        >
          <IconInput
            icon={UserRound}
            id="displayName"
            name="displayName"
            autoComplete="name"
            placeholder="Your name"
            required
            defaultValue={state.displayName ?? ""}
            invalid={!!fe.displayName}
          />
        </Field>
        <Field label="Email address" htmlFor="email" error={fe.email}>
          <IconInput
            icon={Mail}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            defaultValue={state.email ?? prefillEmail ?? ""}
            invalid={!!fe.email}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          error={fe.password}
          hint="At least 10 characters."
        >
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            placeholder="Create a password"
            required
            minLength={10}
            invalid={!!fe.password}
          />
        </Field>
        <Field
          label="Confirm password"
          htmlFor="confirmPassword"
          error={fe.confirmPassword}
        >
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Type it again"
            required
            minLength={10}
            invalid={!!fe.confirmPassword}
          />
        </Field>
        <div>
          <label
            htmlFor="acceptTerms"
            className="flex cursor-pointer items-start gap-3 text-sm text-ink"
          >
            <input
              id="acceptTerms"
              name="acceptTerms"
              type="checkbox"
              required
              aria-invalid={!!fe.acceptTerms || undefined}
              className="mt-0.5 size-[18px] shrink-0 cursor-pointer rounded accent-primary"
            />
            <span>
              I accept the{" "}
              <Link
                href="/terms"
                target="_blank"
                rel="noopener"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Pilot terms
                <span className="sr-only"> (opens in a new tab)</span>
              </Link>{" "}
              and the{" "}
              <Link
                href="/privacy"
                target="_blank"
                rel="noopener"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Privacy policy
                <span className="sr-only"> (opens in a new tab)</span>
              </Link>
              .
            </span>
          </label>
          {fe.acceptTerms && (
            <p className="mt-1.5 pl-[30px] text-xs text-danger" role="alert">
              {fe.acceptTerms}
            </p>
          )}
        </div>
        <div className="pt-1">
          <SubmitButton
            pending={pending}
            idle="Create account"
            busy="Creating account…"
            icon={ArrowRight}
          />
        </div>
      </form>
    </>
  );
}
