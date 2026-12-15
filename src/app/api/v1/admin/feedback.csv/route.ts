import { NextResponse } from "next/server";
import { requireApiUser, route } from "@/lib/api";
import { localDateWAT } from "@/lib/time";
import { feedbackCsv } from "@/modules/feedback";

export const dynamic = "force-dynamic";

/** GET: every feedback response as CSV, for support and admin staff only (checked in the module). */
export const GET = route(async () => {
  const user = await requireApiUser();
  const csv = await feedbackCsv(user.id);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cadenro-feedback-${localDateWAT()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
