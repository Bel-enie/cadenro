/**
 * REAL Novac sandbox check (T34): calls Novac's test environment through Cadenro's adapter with the configured TEST
 * keys and prints redacted evidence. It never touches the database and refuses to run with live keys or live mode.
 *
 *   npm run novac:check        (reads NOVAC_PUBLIC_KEY / NOVAC_SECRET_KEY / PAYMENT_MODE=novac_sandbox from .env)
 *
 * Output contains references, statuses, amounts, domains and Novac transaction ids; never keys or customer data.
 */
import { randomBytes } from "node:crypto";
import { config } from "../src/lib/config";
import { novacProvider } from "../src/modules/payments/novac-provider";
import { ProviderDuplicateReferenceError } from "../src/modules/payments/provider";

const results: Array<{ step: string; ok: boolean; detail: string }> = [];
function record(step: string, ok: boolean, detail: string) {
  results.push({ step, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${step}  (${detail})`);
}
const ref = (tag: string) => `CDN-SBX${tag}-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`;

async function main() {
  const cfg = config();
  if (cfg.PAYMENT_MODE !== "novac_sandbox" || !cfg.NOVAC_PUBLIC_KEY?.startsWith("nc_testpk_") || !cfg.NOVAC_SECRET_KEY?.startsWith("nc_testsk_")) {
    throw new Error("Refusing: this check runs only with PAYMENT_MODE=novac_sandbox and Novac TEST keys.");
  }
  const novac = novacProvider("novac_sandbox");
  const base = { orderId: "00000000-0000-0000-0000-000000000000", publicReference: "CDN-SBX0-CHCK", customer: { email: "sandbox-check@demo.cadenro.test", firstName: "Sandbox", lastName: "Check" }, merchantAccountRef: "novac:test:platform-account", currency: "NGN" as const, returnUrl: `${cfg.APP_URL}/app`, expiresAt: new Date(Date.now() + 600_000).toISOString(), idempotencyKey: "sandbox-check" };
  console.log(`Novac sandbox check at ${new Date().toISOString()} against ${cfg.NOVAC_API_BASE_URL} (test keys; values not shown)\n`);

  // 1. Whole-naira checkout: initiate, then verify through the adapter.
  const a = ref("A");
  const created = await novac.createCheckout({ ...base, merchantReference: a, amountKobo: "150000" });
  record("initiate ₦1,500.00 with the public key", created.checkoutUrl.startsWith("https://checkout.novacpayment.com/") || created.checkoutUrl.includes("novacpayment.com/"), `${a} -> ${new URL(created.checkoutUrl).host}${new URL(created.checkoutUrl).pathname}`);
  const va = await novac.verifyPayment({ merchantReference: a });
  record("verify with the secret key", va.status === "success" || va.status === "pending", `status=${va.status}${va.status === "success" ? ` amountKobo=${va.amountKobo} currency=${va.currency} account=${va.merchantAccountRef} providerRef=${va.providerTransactionRef}` : ` providerStatus=${"providerStatus" in va ? va.providerStatus : ""}`}`);
  if (va.status === "success") record("success is bound to our checkout (nonce echoed, test domain)", va.merchantAccountRef === "novac:test:platform-account" && va.amountKobo === "150000", va.merchantAccountRef);

  // 2. Same reference again must be refused by Novac.
  try {
    await novac.createCheckout({ ...base, merchantReference: a, amountKobo: "150000" });
    record("duplicate reference refused", false, "Novac accepted a duplicate reference");
  } catch (e) {
    record("duplicate reference refused", e instanceof ProviderDuplicateReferenceError, e instanceof Error ? e.name : String(e));
  }

  // 3. Amount with kobo: observed on 11 December 2026 that the test environment reports these as failed.
  const b = ref("B");
  await novac.createCheckout({ ...base, merchantReference: b, amountKobo: "150050" });
  const vb = await novac.verifyPayment({ merchantReference: b });
  record("initiate ₦1,500.50 and verify (observed: test environment fails fractional amounts)", vb.status === "failed" || vb.status === "pending", `status=${vb.status} providerStatus=${"providerStatus" in vb ? vb.providerStatus : ""}`);

  // 4. A reference Novac has never seen.
  const vc = await novac.verifyPayment({ merchantReference: ref("C") });
  record("unknown reference maps to not_found", vc.status === "unknown" && "providerStatus" in vc && vc.providerStatus === "not_found", `status=${vc.status}`);

  // 5. Observation, not a pass/fail of Cadenro: does Novac's test verify endpoint check the key?
  const res = await fetch(`${cfg.NOVAC_API_BASE_URL.replace(/\/$/, "")}/api/v1/checkout/${encodeURIComponent(a)}/verify`, { headers: { Authorization: "Bearer nc_testsk_deliberately_wrong_key_000000000000" } });
  console.log(`INFO  verify with a deliberately wrong key returned http ${res.status} (Cadenro does not rely on the key for authenticity; it requires its own nonce)`);

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} sandbox checks passed. References created: ${a}, ${b}.`);
  if (failed) process.exitCode = 1;
}

main().catch((err) => {
  console.error("SANDBOX CHECK FAILED:", err instanceof Error ? `${err.name}: ${err.message}` : err);
  process.exitCode = 1;
});
