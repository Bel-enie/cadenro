import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutAction } from "@/app/auth/actions";
import { Button, Card, Field, inputClass, Notice, PageHeader, textareaClass } from "@/components/ui";
import { isDomainError } from "@/lib/errors";
import { requireContext } from "@/lib/session";
import { rememberVendor } from "@/lib/vendor-context";
import { requestVendorOnboarding } from "@/modules/catalog";

export const metadata: Metadata = { title: "Settings" };

async function onboardAction(formData: FormData) {
  "use server";
  const ctx = await requireContext("/app/settings");
  try {
    const vendorId = await requestVendorOnboarding(ctx.user.id, { name: formData.get("name"), locationText: formData.get("locationText"), description: formData.get("description") ?? "" });
    await rememberVendor(vendorId);
  } catch (err) {
    redirect(`/app/settings?error=${encodeURIComponent(isDomainError(err) ? err.message : "Could not submit the request.")}`);
  }
  redirect("/vendor?welcome=1");
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const ctx = await requireContext("/app/settings");
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Account" />
      <Card className="p-5">
        <h2 className="font-semibold">Your details</h2>
        <dl className="mt-2 grid gap-1 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Name</dt>
            <dd>{ctx.user.displayName}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Email</dt>
            <dd>{ctx.user.email}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-muted">
          We keep your name, email, orders and pickup events. See the{" "}
          <Link href="/privacy" className="underline">
            privacy page
          </Link>{" "}
          for retention and how to request deletion.
        </p>
        <form action={signOutAction} className="mt-4">
          <Button type="submit" variant="secondary" size="sm">
            Sign out
          </Button>
        </form>
      </Card>

      {ctx.memberships.length > 0 ? (
        <Card className="p-5">
          <h2 className="font-semibold">Vendor workspaces</h2>
          <ul className="mt-2 text-sm">
            {ctx.memberships.map((m) => (
              <li key={m.vendorId} className="flex justify-between gap-3 py-1">
                <span>
                  {m.vendorName} <span className="text-muted">({m.role.toLowerCase()})</span>
                </span>
                <Link href="/vendor" className="text-primary underline">
                  Open
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <Card className="p-5">
          <h2 id="vendor" className="font-semibold">
            Run a kitchen? Request vendor onboarding
          </h2>
          <p className="mt-1 text-sm text-muted">Creates a pending vendor that you own. An administrator reviews it and links a payment account before anything can be published or sold.</p>
          {error && (
            <Notice tone="danger" className="mt-3">
              {error}
            </Notice>
          )}
          <form action={onboardAction} className="mt-4 space-y-3">
            <Field label="Business name" htmlFor="name">
              <input id="name" name="name" required minLength={2} maxLength={80} className={inputClass} />
            </Field>
            <Field label="Location on campus" htmlFor="locationText" hint="For example: Behind Moremi Hall, kiosk 4">
              <input id="locationText" name="locationText" required minLength={2} maxLength={200} className={inputClass} />
            </Field>
            <Field label="Short description" htmlFor="description">
              <textarea id="description" name="description" rows={3} maxLength={600} className={textareaClass} />
            </Field>
            <Button type="submit">Submit request</Button>
          </form>
        </Card>
      )}
    </div>
  );
}
