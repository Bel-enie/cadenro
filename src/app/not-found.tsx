import Link from "next/link";
import { Wordmark } from "@/components/marketing/site-nav";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6">
        <Wordmark />
      </header>
      <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">That page is not on the menu</h1>
        <p className="mt-2 text-muted">The link may be old, or the page may belong to a workspace you are not signed in to.</p>
        <div className="mt-6 flex gap-2">
          <Link href="/" className={buttonClass("primary")}>
            Home
          </Link>
          <Link href="/marketplace" className={buttonClass("secondary")}>
            Marketplace
          </Link>
        </div>
      </main>
    </div>
  );
}
