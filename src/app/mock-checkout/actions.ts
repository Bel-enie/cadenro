"use server";

import { redirect } from "next/navigation";
import { config } from "@/lib/config";
import { one } from "@/lib/db";
import { requireContext } from "@/lib/session";
import { settleMockTransaction } from "@/modules/payments/mock-provider";
import { verifyAttempt } from "@/modules/payments/verify";

export type MockOutcome = "success" | "failed" | "pending" | "wrong_amount" | "wrong_merchant";

/**
 * Simulates what the customer does on the provider's page. Demo mode only.
 * Settling writes to the mock provider's own table; the order only changes after the server verifies with the provider.
 */
export async function settleMockAction(formData: FormData): Promise<void> {
  if (config().PAYMENT_MODE !== "mock") throw new Error("Mock checkout is unavailable outside mock payment mode.");
  const ref = String(formData.get("ref") ?? "");
  const outcome = String(formData.get("outcome") ?? "") as MockOutcome;
  const ctx = await requireContext(`/mock-checkout/${encodeURIComponent(ref)}`);
  const attempt = await one<{ order_id: string; student_id: string; expected_amount_kobo: string }>(
    "select pa.order_id, o.student_id, pa.expected_amount_kobo from payment_attempts pa join orders o on o.id = pa.order_id where pa.merchant_reference = $1",
    [ref],
  );
  if (!attempt || attempt.student_id !== ctx.user.id) throw new Error("Checkout not found.");
  const expected = BigInt(attempt.expected_amount_kobo);
  switch (outcome) {
    case "success":
      await settleMockTransaction(ref, { outcome: "success" });
      break;
    case "failed":
      await settleMockTransaction(ref, { outcome: "failed" });
      break;
    case "pending":
      await settleMockTransaction(ref, { outcome: "pending" });
      break;
    case "wrong_amount":
      await settleMockTransaction(ref, { outcome: "success", paidAmountKobo: (expected > 10000n ? expected - 10000n : expected + 10000n).toString() });
      break;
    case "wrong_merchant":
      await settleMockTransaction(ref, { outcome: "success", merchantAccountRef: "mock-merchant-someone-else" });
      break;
    default:
      throw new Error("Unknown outcome.");
  }
  // Return-from-checkout only *triggers* a server-side check; it never marks anything paid by itself.
  await verifyAttempt(ref, { type: "STUDENT", id: ctx.user.id }, "mock_checkout_return").catch(() => undefined);
  redirect(`/app/orders/${attempt.order_id}?from=checkout`);
}
