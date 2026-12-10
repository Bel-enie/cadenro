import { NextResponse } from "next/server";
import { requireApiUser, route } from "@/lib/api";
import { MANAGERS, requireVendorRole } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { localDateWAT } from "@/lib/time";
import { toCsv, vendorTransactions } from "@/modules/analytics";

export const dynamic = "force-dynamic";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** GET ?from=YYYY-MM-DD&to=YYYY-MM-DD — ledger export for managers. Formula-injection safe (see toCsv). */
export const GET = route<{ vendorId: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const { vendorId } = await params;
  await requireVendorRole(user.id, vendorId, MANAGERS);
  const url = new URL(req.url);
  const to = url.searchParams.get("to") ?? localDateWAT();
  const from = url.searchParams.get("from") ?? to;
  if (!DATE.test(from) || !DATE.test(to)) throw new DomainError("VALIDATION_ERROR", "from/to must be YYYY-MM-DD.");
  const view = await vendorTransactions(vendorId, from, to);
  const csv = toCsv(
    view.entries.map((e) => ({
      recorded_at_utc: e.recordedAt,
      entry_type: e.entryType,
      classification: e.classification,
      amount_kobo: e.amountKobo,
      order_reference: e.publicReference,
      merchant_reference: e.merchantReference,
      provider_reference: e.externalRef,
      payment_mode: e.mode,
      data_mode: e.dataMode,
    })),
  );
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cadenro-ledger-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
