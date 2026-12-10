"use client";

import { switchVendorAction } from "@/app/vendor/actions";
import type { Membership } from "@/lib/auth";

export function VendorSwitcher({
  memberships,
  current,
}: {
  memberships: Membership[];
  current: string;
}) {
  if (memberships.length < 2) return null;
  return (
    <form action={switchVendorAction}>
      <label className="sr-only" htmlFor="vendor-switch">
        Switch vendor
      </label>
      <select
        id="vendor-switch"
        name="vendorId"
        defaultValue={current}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="h-9 max-w-48 rounded-control border border-border bg-surface px-2 text-sm"
      >
        {memberships.map((m) => (
          <option key={m.vendorId} value={m.vendorId}>
            {m.vendorName}
          </option>
        ))}
      </select>
    </form>
  );
}
