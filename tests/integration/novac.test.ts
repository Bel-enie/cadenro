import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { counters, makeVendorFixture, resetDb, type VendorFixture } from "./fixtures";

/**
 * Cadenro's Novac path on a real PostgreSQL with Novac's HTTP API replaced by an in-memory fake. MOCKED provider:
 * this proves Cadenro's state machine, ledger and quarantine rules under Novac's documented responses, not Novac.
 * Real sandbox calls are made by scripts/novac-sandbox-check.ts and the smoke suite in sandbox mode.
 */

Object.assign(process.env, {
  PAYMENT_MODE: "novac_sandbox",
  NOVAC_PUBLIC_KEY: "nc_testpk_integration0000000000000000000000",
  NOVAC_SECRET_KEY: "nc_testsk_integration0000000000000000000000",
  NOVAC_WEBHOOK_ALLOWED_IPS: "18.233.137.110",
});
const { resetConfigCache } = await import("@/lib/config");
resetConfigCache();
const { q, one, closePool } = await import("@/lib/db");
const { createHold } = await import("@/modules/reservations");
const { startCheckout } = await import("@/modules/payments/checkout");
const { verifyAttempt, pollPendingAttempts } = await import("@/modules/payments/verify");
const { ingestUntrustedWebhook } = await import("@/modules/payments/webhook");
const { mockProvider, settleMockTransaction } = await import("@/modules/payments/mock-provider");
const { checkoutNonce, koboToNaira, novacAccountRef } = await import("@/modules/payments/novac-provider");

// ---- In-memory stand-in for Novac's documented initiate/verify behaviour ----
interface FakeTxn {
  reference: string;
  amount: number;
  currency: string;
  metaData: string;
  status: string;
  domain: string;
  id: number;
  /** Payment channel Novac reports; defaults to "card". Its test environment leaves it empty when nobody paid. */
  channel?: string;
}
const novac = new Map<string, FakeTxn>();
let nextId = 5000;
let createMode: "ok" | "duplicate" | "timeout_after_create" = "ok";
const fakeFetch = vi.fn(async (url: string, init: RequestInit) => {
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  if (url.endsWith("/api/v1/initiate")) {
    const b = JSON.parse(String(init.body));
    if (createMode === "duplicate" || novac.has(b.transactionReference)) return json(400, { status: false, message: "Transaction record exist" });
    novac.set(b.transactionReference, { reference: b.transactionReference, amount: b.amount, currency: b.currency, metaData: b.metaData, status: "pending", domain: "test", id: nextId++ });
    if (createMode === "timeout_after_create") {
      const e = new Error("aborted");
      e.name = "AbortError";
      throw e;
    }
    return json(200, { status: true, message: "Transaction Initialized successfully", data: { transactionReference: b.transactionReference, amount: b.amount, paymentRedirectUrl: `https://checkout.novacpayment.com/pay/payments?reference=${b.transactionReference}` } });
  }
  const m = url.match(/\/api\/v1\/checkout\/([^/]+)\/verify$/);
  if (m) {
    const t = novac.get(decodeURIComponent(m[1]!));
    if (!t) return json(404, { status: false, message: "Invalid reference, transaction not found." });
    return json(200, { status: true, data: { status: t.status, id: t.id, transactionReference: t.reference, amount: t.amount, chargedAmount: t.amount, currency: t.currency, domain: t.domain, channel: t.channel ?? "card", checkoutMetadata: t.metaData } });
  }
  return json(404, {});
});
vi.stubGlobal("fetch", fakeFetch);

const key = () => randomBytes(8).toString("hex");
const SYSTEM = { type: "SYSTEM" as const, id: null };
const NOVAC_IP = { ip: "18.233.137.110" };
const OTHER_IP = { ip: "203.0.113.9" };

async function novacFixture(portions = 5, slotUnits = 5): Promise<VendorFixture> {
  const f = await makeVendorFixture({ portions, slotUnits });
  await q("update vendors set payment_account_ref = $2 where id = $1", [f.vendorId, novacAccountRef("novac_sandbox")]);
  return f;
}
async function holdAndCheckout(f: VendorFixture, quantity = 2) {
  const hold = await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0]!, quantity, menuVersion: 1 }] }, key());
  const checkout = await startCheckout(f.studentId, hold.orderId, key());
  return { hold, checkout };
}
const orderState = (id: string) =>
  one<{ payment_state: string; allocation_state: string }>("select payment_state, allocation_state from orders where id = $1", [id]);
const attempt = (ref: string) => one<{ status: string; provider_status: string; provider: string; mode: string }>("select status, provider_status, provider, mode from payment_attempts where merchant_reference = $1", [ref]);
const ledger = (orderId: string) => q<{ classification: string; amount_kobo: string; external_ref: string }>("select classification, amount_kobo, external_ref from financial_entries where order_id = $1 order by recorded_at", [orderId]);
const cases = (orderId: string) => q<{ type: string; summary: string }>("select type, summary from support_cases where order_id = $1", [orderId]);

beforeAll(resetDb);
beforeEach(() => {
  createMode = "ok";
});
afterAll(async () => {
  vi.unstubAllGlobals();
  await closePool();
});

describe("Novac checkout and independent verification", () => {
  it("initiates with a 16+ character reference and decimal naira, stays unpaid while Novac says pending, then commits once on success", async () => {
    const f = await novacFixture();
    const { hold, checkout } = await holdAndCheckout(f);
    expect(checkout.merchantReference).toMatch(/^CDN-[0-9A-Z]{4}-[0-9A-Z]{4}-PAY1$/);
    expect(checkout.checkoutUrl).toBe(`https://checkout.novacpayment.com/pay/payments?reference=${checkout.merchantReference}`);
    const t = novac.get(checkout.merchantReference)!;
    expect(t.amount).toBe(koboToNaira(hold.totalKobo));
    expect(t.currency).toBe("NGN");
    expect(JSON.parse(t.metaData).cadenro.nonce).toBe(checkoutNonce(checkout.merchantReference));
    expect(await attempt(checkout.merchantReference)).toMatchObject({ provider: "novac", mode: "novac_sandbox", status: "CHECKOUT_PENDING" });

    const pending = await verifyAttempt(checkout.merchantReference, SYSTEM, "callback");
    expect(pending.attemptStatus).toBe("CHECKOUT_PENDING");
    expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "PENDING", allocation_state: "HELD" });
    expect(await ledger(hold.orderId)).toHaveLength(0);

    t.status = "successful";
    const outcomes = await Promise.all(Array.from({ length: 4 }, () => verifyAttempt(checkout.merchantReference, SYSTEM, "poll")));
    expect(outcomes.filter((o) => o.commit === "VERIFIED_ALLOCATED")).toHaveLength(1);
    expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "VERIFIED", allocation_state: "ALLOCATED" });
    expect(await ledger(hold.orderId)).toEqual([{ classification: "PRIMARY", amount_kobo: hold.totalKobo, external_ref: `novac-${t.id}` }]);
    const c = await counters(f);
    expect(c.slots[0]).toMatchObject({ held_units: 0, allocated_units: 2 });
  });

  it("a 'successful' answer naming no payment channel (Novac's test environment settling an unpaid checkout) leaves the order unpaid", async () => {
    const f = await novacFixture();
    const { hold, checkout } = await holdAndCheckout(f);
    Object.assign(novac.get(checkout.merchantReference)!, { status: "successful", channel: "" });
    const r = await verifyAttempt(checkout.merchantReference, SYSTEM, "callback");
    expect(r.commit).toBeUndefined();
    expect(r.attemptStatus).toBe("CHECKOUT_PENDING");
    expect(r.providerStatus).toBe("successful_without_channel");
    expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "PENDING", allocation_state: "HELD" });
    expect(await ledger(hold.orderId)).toHaveLength(0);
    // The customer then really pays: the channel appears and the order is paid exactly once.
    novac.get(checkout.merchantReference)!.channel = "card";
    expect((await verifyAttempt(checkout.merchantReference, SYSTEM, "poll")).commit).toBe("VERIFIED_ALLOCATED");
    expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "VERIFIED", allocation_state: "ALLOCATED" });
  });

  it("quarantines a 'successful' transaction under our reference that lacks our nonce (not our checkout)", async () => {
    const f = await novacFixture();
    const { hold, checkout } = await holdAndCheckout(f);
    const t = novac.get(checkout.merchantReference)!;
    t.status = "successful";
    t.metaData = JSON.stringify({ cadenro: { nonce: "someone-else" } });
    const out = await verifyAttempt(checkout.merchantReference, SYSTEM, "poll");
    expect(out.commit).toBe("QUARANTINED");
    expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "PENDING" });
    expect(await ledger(hold.orderId)).toHaveLength(0);
    expect((await cases(hold.orderId)).map((x) => x.type)).toContain("MERCHANT_UNCONFIRMED");
  });

  it("quarantines a live-domain success seen by a sandbox deployment", async () => {
    const f = await novacFixture();
    const { hold, checkout } = await holdAndCheckout(f);
    Object.assign(novac.get(checkout.merchantReference)!, { status: "successful", domain: "live" });
    expect((await verifyAttempt(checkout.merchantReference, SYSTEM, "poll")).commit).toBe("QUARANTINED");
    expect(await ledger(hold.orderId)).toHaveLength(0);
  });

  it("records an amount mismatch as unmatched money with a case and leaves the order unpaid", async () => {
    const f = await novacFixture();
    const { hold, checkout } = await holdAndCheckout(f);
    Object.assign(novac.get(checkout.merchantReference)!, { status: "successful", amount: 1 });
    expect((await verifyAttempt(checkout.merchantReference, SYSTEM, "poll")).commit).toBe("AMOUNT_MISMATCH");
    expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "PENDING", allocation_state: "HELD" });
    expect((await ledger(hold.orderId)).map((e) => e.classification)).toEqual(["UNMATCHED"]);
    expect((await cases(hold.orderId)).map((x) => x.type)).toContain("AMOUNT_MISMATCH");
  });

  it("keeps watching a failed Novac payment, which Novac documents can later succeed", async () => {
    const f = await novacFixture();
    const { hold, checkout } = await holdAndCheckout(f);
    const t = novac.get(checkout.merchantReference)!;
    t.status = "abandoned";
    expect((await verifyAttempt(checkout.merchantReference, SYSTEM, "poll")).attemptStatus).toBe("FAILED");
    t.status = "successful";
    await q("update payment_attempts set last_checked_at = null, created_at = now() - interval '6 minutes' where merchant_reference = $1", [checkout.merchantReference]);
    await pollPendingAttempts();
    expect(await attempt(checkout.merchantReference)).toMatchObject({ status: "VERIFIED" });
    expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "VERIFIED", allocation_state: "ALLOCATED" });
  });

  it("a poll whose time budget is spent starts no Novac call and leaves the attempt for the next run", async () => {
    const f = await novacFixture();
    const { checkout } = await holdAndCheckout(f);
    await q("update payment_attempts set last_checked_at = null, created_at = now() - interval '6 minutes' where merchant_reference = $1", [checkout.merchantReference]);
    fakeFetch.mockClear();
    expect(await pollPendingAttempts(25, 0)).toBe(0);
    expect(fakeFetch).not.toHaveBeenCalled();
    expect(await pollPendingAttempts()).toBeGreaterThan(0);
    expect(fakeFetch).toHaveBeenCalled();
  });

  it("the background poll leaves a checkout alone for its first minutes, so it cannot settle one the customer is still paying", async () => {
    const f = await novacFixture();
    const { checkout } = await holdAndCheckout(f);
    fakeFetch.mockClear();
    await pollPendingAttempts();
    expect(fakeFetch.mock.calls.filter(([u]) => String(u).includes(checkout.merchantReference))).toHaveLength(0);
    await q("update payment_attempts set created_at = now() - interval '6 minutes' where merchant_reference = $1", [checkout.merchantReference]);
    await pollPendingAttempts();
    expect(fakeFetch.mock.calls.filter(([u]) => String(u).includes(checkout.merchantReference))).toHaveLength(1);
  });

  it("a lost create response leaves the attempt uncertain; the retry asks Novac first and resumes without a second charge", async () => {
    const f = await novacFixture();
    const hold = await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0]!, quantity: 1, menuVersion: 1 }] }, key());
    const k = key();
    createMode = "timeout_after_create";
    await expect(startCheckout(f.studentId, hold.orderId, k)).rejects.toMatchObject({ code: "PAYMENT_UNCERTAIN" });
    createMode = "ok";
    const ref = (await one<{ merchant_reference: string }>("select merchant_reference from payment_attempts where order_id = $1", [hold.orderId]))!.merchant_reference;
    expect(await attempt(ref)).toMatchObject({ status: "CREATED" });
    // Novac holds the reference; re-initiating it is refused as a duplicate, so the attempt is watched and a fresh one is needed.
    await expect(startCheckout(f.studentId, hold.orderId, k)).rejects.toMatchObject({ code: "PAYMENT_UNCERTAIN" });
    expect(await attempt(ref)).toMatchObject({ status: "UNKNOWN", provider_status: "duplicate_reference" });
    const fresh = await startCheckout(f.studentId, hold.orderId, key());
    expect(fresh.merchantReference).toMatch(/-PAY2$/);
    expect(fresh.status).toBe("CHECKOUT_PENDING");
  });

  it("an attempt pinned to the mock (sample data) still settles and verifies while Novac is configured", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const hold = await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0]!, quantity: 1, menuVersion: 1 }] }, key());
    const c = await startCheckout(f.studentId, hold.orderId, key(), { provider: mockProvider });
    expect(c.checkoutUrl).toMatch(/\/mock-checkout\//);
    await settleMockTransaction(c.merchantReference, { outcome: "success" });
    expect((await verifyAttempt(c.merchantReference, SYSTEM, "seed")).commit).toBe("VERIFIED_ALLOCATED");
    expect(novac.has(c.merchantReference)).toBe(false);
  });
});

describe("Novac webhooks are hints, never evidence", () => {
  it("a forged 'successful' webhook cannot pay an order Novac still reports as pending", async () => {
    const f = await novacFixture();
    const { hold, checkout } = await holdAndCheckout(f);
    const forged = JSON.stringify({ data: { transactionReference: checkout.merchantReference, status: "successful", amount: 999999 }, notify: "transaction", notifyType: "successful" });
    const r = await ingestUntrustedWebhook(forged, OTHER_IP);
    expect(r).toMatchObject({ duplicate: false, trusted: false, verified: [{ merchantReference: checkout.merchantReference, status: "CHECKOUT_PENDING" }] });
    expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "PENDING" });
    expect(await ledger(hold.orderId)).toHaveLength(0);
  });

  it("a webhook from Novac's documented address triggers verification; a redelivery is recognised as a duplicate", async () => {
    const f = await novacFixture();
    const { hold, checkout } = await holdAndCheckout(f);
    novac.get(checkout.merchantReference)!.status = "successful";
    const body = JSON.stringify({ data: { transactionReference: checkout.merchantReference, status: "successful" }, notify: "transaction", notifyType: "successful" });
    const first = await ingestUntrustedWebhook(body, NOVAC_IP);
    expect(first).toMatchObject({ duplicate: false, trusted: true, verified: [{ status: "VERIFIED" }] });
    const again = await ingestUntrustedWebhook(body, NOVAC_IP);
    expect(again).toMatchObject({ duplicate: true });
    expect(await ledger(hold.orderId)).toHaveLength(1);
    const event = await one<{ trusted: boolean; processing_state: string }>("select trusted, processing_state from payment_events where merchant_reference = $1", [checkout.merchantReference]);
    expect(event).toMatchObject({ trusted: true, processing_state: "PROCESSED" });
  });

  it("a reversal reported after verification opens a case and changes nothing silently", async () => {
    const f = await novacFixture();
    const { hold, checkout } = await holdAndCheckout(f);
    novac.get(checkout.merchantReference)!.status = "successful";
    await verifyAttempt(checkout.merchantReference, SYSTEM, "poll");
    const r = await ingestUntrustedWebhook(JSON.stringify({ data: { transactionReference: checkout.merchantReference, status: "reversed" }, notify: "transaction", notifyType: "reversed" }), NOVAC_IP);
    expect(r.verified).toEqual([{ merchantReference: checkout.merchantReference, status: "REVERSAL_REPORTED" }]);
    expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "VERIFIED" });
    expect((await cases(hold.orderId)).some((c) => c.summary.includes("reversed"))).toBe(true);
  });

  it("ignores references Cadenro never issued", async () => {
    const r = await ingestUntrustedWebhook(JSON.stringify({ data: { transactionReference: "CDN-ZZZZ-ZZZZ-PAY9", status: "successful" }, notifyType: "successful" }), NOVAC_IP);
    expect(r).toMatchObject({ duplicate: false, candidateReferences: 1, verified: [] });
  });
});
