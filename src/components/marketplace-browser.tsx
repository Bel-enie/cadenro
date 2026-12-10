import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
import { listPublishedVendors } from "@/modules/catalog";
import { cn } from "@/components/ui";
import { VendorCard } from "@/components/marketing/vendor-card";
import { EmptyState } from "@/components/ui";

/** Search + category filter over published vendors. Used on the public site and inside the student app. */
export async function MarketplaceBrowser({
  q = "",
  c = "",
  basePath,
  action,
}: {
  q?: string;
  c?: string;
  basePath: string;
  action: string;
}) {
  const all = await listPublishedVendors();
  const categories = [...new Set(all.flatMap((v) => v.categories))].sort();
  const needle = q.trim().toLowerCase();
  const vendors = all.filter(
    (v) =>
      (!needle ||
        `${v.name} ${v.description} ${v.locationText} ${v.categories.join(" ")}`
          .toLowerCase()
          .includes(needle)) &&
      (!c || v.categories.includes(c)),
  );
  return (
    <>
      {/* Client-side GET navigation: results update without a full reload, keeping scroll position and focus. */}
      <Form
        action={action}
        scroll={false}
        role="search"
        className="flex flex-wrap gap-2"
      >
        <div className="relative min-w-56 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint"
          />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search dishes, kitchens or locations"
            aria-label="Search kitchens and dishes"
            className="h-11 w-full rounded-control border border-border bg-surface pl-10 pr-3 text-sm transition-colors focus:border-primary"
          />
        </div>
        {c && <input type="hidden" name="c" value={c} />}
        <button
          type="submit"
          className="h-11 rounded-control bg-primary px-4 text-sm font-medium text-white transition-[background-color,transform] duration-[140ms] hover:bg-primary-dark active:scale-[0.97]"
        >
          Search
        </button>
      </Form>
      {categories.length > 0 && (
        <nav
          aria-label="Categories"
          className="-mx-1 mb-6 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1"
        >
          {["", ...categories].map((cat) => {
            const active = cat === c;
            const params = new URLSearchParams();
            if (q) params.set("q", q);
            if (cat) params.set("c", cat);
            const qs = params.toString();
            return (
              <Link
                key={cat || "all"}
                href={qs ? `${action}?${qs}` : action}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition-[background-color,border-color,color] duration-[140ms]",
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-surface text-muted hover:border-primary/40 hover:text-ink",
                )}
              >
                {cat || "All"}
              </Link>
            );
          })}
        </nav>
      )}
      <p className="sr-only" aria-live="polite">
        {vendors.length} kitchen{vendors.length === 1 ? "" : "s"} shown
      </p>
      {vendors.length ? (
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {vendors.map((v) => (
            <VendorCard key={v.id} v={v} basePath={basePath} />
          ))}
        </ul>
      ) : (
        <EmptyState
          title={
            all.length
              ? "No kitchens match that filter"
              : "No kitchens are published yet"
          }
          body={
            all.length
              ? "Try a different search or category."
              : "Kitchens appear here as soon as they publish a menu."
          }
        />
      )}
    </>
  );
}
