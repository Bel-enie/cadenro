"use client";

import { usePathname, useSearchParams } from "next/navigation";

/** Hidden form field carrying the page the user is on, so a server action can send them back to it. */
export function CurrentPathInput({ name = "back" }: { name?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const qs = params.toString();
  return (
    <input
      type="hidden"
      name={name}
      value={qs ? `${pathname}?${qs}` : pathname}
    />
  );
}
