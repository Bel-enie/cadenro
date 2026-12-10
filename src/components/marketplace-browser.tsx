import { listPublishedVendors } from "@/modules/catalog";
import { VendorCard } from "@/components/marketing/vendor-card";
import { EmptyState } from "@/components/ui";

/** Search + category filter over published vendors. Used on the public site and inside the student app. */
export async function MarketplaceBrowser({ q = "", c = "", basePath, action }: { q?: string; c?: string; basePath: string; action: string }) {
  const all = await listPublishedVendors();
  const categories = [...new Set(all.flatMap((v) => v.categories))].sort();
  const needle = q.trim().toLowerCase();
  const vendors = all.filter((v) => (!needle || `${v.name} ${v.description} ${v.locationText} ${v.categories.join(" ")}`.toLowerCase().includes(needle)) && (!c || v.categories.includes(c)));
  return (
    <>
      <form className="mb-6 flex flex-wrap gap-2" role="search" action={action}>
        <input type="search" name="q" defaultValue={q} placeholder="Search dishes, kitchens or locations" aria-label="Search vendors" className="h-11 min-w-56 flex-1 rounded-control border border-border bg-surface px-3 text-sm" />
        <select name="c" defaultValue={c} aria-label="Category" className="h-11 rounded-control border border-border bg-surface px-3 text-sm">
          <option value="">All categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <button type="submit" className="h-11 rounded-control bg-primary px-4 text-sm font-medium text-white hover:bg-primary-dark">
          Filter
        </button>
      </form>
      {vendors.length ? (
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {vendors.map((v) => (
            <VendorCard key={v.id} v={v} basePath={basePath} />
          ))}
        </ul>
      ) : (
        <EmptyState title={all.length ? "No kitchens match that filter" : "No kitchens are published yet"} body={all.length ? "Try a different search or category." : "Sample kitchens can be loaded with the seed script; real kitchens appear here as soon as they publish."} />
      )}
    </>
  );
}
