import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Novac adapter against a stubbed fetch. These are MOCKED tests of Cadenro's code: they prove request shape, status
 * mapping and the fail-closed rules, not Novac's behaviour (see scripts/novac-sandbox-check.ts for real sandbox calls).
 */

const ENV = {
  APP_URL: "http://localhost:3000",
  APP_ENV: "test",
  DATA_MODE: "demo",
  PAYMENT_MODE: "novac_sandbox",
  DATABASE_URL: "postgres://unit-test-only",
  PICKUP_SIGNING_SECRET: "unit-pickup-signing-secret-0123456789abcdef",
  JOB_AUTH_SECRET: "unit-job-auth-secret-0123456789abcdef-xyz",
  NOVAC_PUBLIC_KEY: "nc_testpk_unitpublic000000000000000000000000",
  NOVAC_SECRET_KEY: "nc_testsk_unitsecret000000000000000000000000",
};
Object.assign(process.env, ENV);
const { resetConfigCache } = await import("@/lib/config");
resetConfigCache();
const novac = await import("@/modules/payments/novac-provider");
const { ProviderDuplicateReferenceError, ProviderUnavailableError, ProviderUncertainError } = await import("@/modules/payments/provider");
const provider = novac.novacProvider("novac_sandbox");

const REF = "CDN-AB12-CD34-PAY1";
const checkoutInput = {
  orderId: "00000000-0000-0000-0000-000000000001",
  publicReference: "CDN-AB12-CD34",
  merchantReference: REF,
  customer: { email: "student@test.invalid", firstName: "Ayo", lastName: "Bello" },
  merchantAccountRef: "novac:test:platform-account",
  amountKobo: "180000",
  currency: "NGN" as const,
  returnUrl: "http://localhost:3000/app/orders/x",
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
  idempotencyKey: "unit-key-0001",
};

type Call = { url: string; init: RequestInit };
let calls: Call[] = [];
function respond(status: number, body: unknown) {
  const fn = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}
function verifyBody(over: Record<string, unknown> = {}) {
  return {
    status: true,
    message: "Transaction details retrieved successfully",
    data: {
      status: "successful",
      id: 2103943,
      transactionReference: REF,
      amount: 1800,
      chargedAmount: 1800,
      currency: "NGN",
      domain: "test",
      channel: "card",
      checkoutMetadata: JSON.stringify({ cadenro: { order: "CDN-AB12-CD34", nonce: novac.checkoutNonce(REF) } }),
      ...over,
    },
  };
}

beforeEach(() => {
  calls = [];
});
afterEach(() => vi.unstubAllGlobals());

describe("money conversion (Novac's REST API uses decimal naira; Cadenro stores integer kobo)", () => {
  it("converts kobo to naira exactly", () => {
    expect(novac.koboToNaira("180000")).toBe(1800);
    expect(novac.koboToNaira("150050")).toBe(1500.5);
    expect(novac.koboToNaira("1")).toBe(0.01);
  });
  it("converts naira to kobo only when it is a whole number of kobo", () => {
    expect(novac.nairaToKobo(1800)).toBe(180000n);
    expect(novac.nairaToKobo(1500.5)).toBe(150050n);
    expect(novac.nairaToKobo(0.1 + 0.2)).toBe(30n);
    expect(novac.nairaToKobo(10.555)).toBeNull();
    expect(novac.nairaToKobo(-1)).toBeNull();
    expect(novac.nairaToKobo(Number.NaN)).toBeNull();
  });
});

describe("checkout initialisation (POST /api/v1/initiate, public key)", () => {
  it("sends the documented fields with the public key, decimal naira and a nonce in metaData", async () => {
    respond(200, { status: true, message: "Transaction Initialized successfully", data: { transactionReference: REF, amount: 1800, paymentRedirectUrl: `https://checkout.novacpayment.com/pay/payments?reference=${REF}` } });
    const out = await provider.createCheckout(checkoutInput);
    expect(out.checkoutUrl).toBe(`https://checkout.novacpayment.com/pay/payments?reference=${REF}`);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe("https://api.novacpayment.com/api/v1/initiate");
    expect(calls[0]!.init.method).toBe("POST");
    expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBe(`Bearer ${ENV.NOVAC_PUBLIC_KEY}`);
    const body = JSON.parse(String(calls[0]!.init.body));
    expect(body).toMatchObject({ transactionReference: REF, amount: 1800, currency: "NGN", redirectUrl: checkoutInput.returnUrl, checkoutCustomerData: { email: "student@test.invalid", firstName: "Ayo", lastName: "Bello" } });
    expect(JSON.parse(body.metaData)).toEqual({ cadenro: { order: "CDN-AB12-CD34", nonce: novac.checkoutNonce(REF) } });
    expect(String(calls[0]!.init.body)).not.toContain(ENV.NOVAC_SECRET_KEY);
  });
  it("refuses references Novac would reject (shorter than 16 characters)", async () => {
    respond(200, {});
    await expect(provider.createCheckout({ ...checkoutInput, merchantReference: "CDN-AB12-CD34-1" })).rejects.toThrow(/16–50/);
    expect(calls).toHaveLength(0);
  });
  it("maps a duplicate reference to ProviderDuplicateReferenceError", async () => {
    respond(400, { status: false, message: "Transaction record exist" });
    await expect(provider.createCheckout(checkoutInput)).rejects.toBeInstanceOf(ProviderDuplicateReferenceError);
  });
  it("refuses a checkout address outside novacpayment.com", async () => {
    respond(200, { status: true, data: { transactionReference: REF, paymentRedirectUrl: "https://novacpayment.com.evil.example/pay" } });
    await expect(provider.createCheckout(checkoutInput)).rejects.toBeInstanceOf(ProviderUnavailableError);
  });
  it("treats provider errors as unavailable and a timeout as uncertain (the checkout may exist)", async () => {
    respond(503, { status: false, message: "down" });
    await expect(provider.createCheckout(checkoutInput)).rejects.toBeInstanceOf(ProviderUnavailableError);
    vi.stubGlobal("fetch", vi.fn(async () => {
      const e = new Error("aborted");
      e.name = "AbortError";
      throw e;
    }));
    await expect(provider.createCheckout(checkoutInput)).rejects.toBeInstanceOf(ProviderUncertainError);
  });
  it("only allows Novac https checkout hosts", () => {
    expect(provider.isCheckoutUrlAllowed("https://checkout.novacpayment.com/pay/payments?reference=x")).toBe(true);
    expect(provider.isCheckoutUrlAllowed("https://www.app.novacpayment.com/pay/payments?reference=x")).toBe(true);
    expect(provider.isCheckoutUrlAllowed("http://checkout.novacpayment.com/pay")).toBe(false);
    expect(provider.isCheckoutUrlAllowed("https://evilnovacpayment.com/pay")).toBe(false);
    expect(provider.isCheckoutUrlAllowed("https://novacpayment.com.evil.example/pay")).toBe(false);
  });
});

describe("verification (GET /api/v1/checkout/{ref}/verify, secret key)", () => {
  it("credits a successful test-domain payment carrying our nonce, in kobo, bound to the platform account", async () => {
    respond(200, verifyBody());
    const v = await provider.verifyPayment({ merchantReference: REF });
    expect(calls[0]!.url).toBe(`https://api.novacpayment.com/api/v1/checkout/${REF}/verify`);
    expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBe(`Bearer ${ENV.NOVAC_SECRET_KEY}`);
    expect(v).toMatchObject({ status: "success", providerTransactionRef: "novac-2103943", merchantAccountRef: "novac:test:platform-account", amountKobo: "180000", currency: "NGN" });
  });
  it("reports success without our nonce as an unconfirmed account (the verifier quarantines it)", async () => {
    respond(200, verifyBody({ checkoutMetadata: JSON.stringify({ cadenro: { nonce: "forged" } }) }));
    expect(await provider.verifyPayment({ merchantReference: REF })).toMatchObject({ status: "success", merchantAccountRef: "unconfirmed:checkout-metadata" });
    respond(200, verifyBody({ checkoutMetadata: undefined }));
    expect(await provider.verifyPayment({ merchantReference: REF })).toMatchObject({ status: "success", merchantAccountRef: "unconfirmed:checkout-metadata" });
  });
  it("treats 'successful' with no payment channel as not paid (Novac's test environment settling an unpaid checkout)", async () => {
    for (const channel of ["", "  ", null, undefined]) {
      respond(200, verifyBody({ channel, transactionFee: 0, card: { first6Digits: "", last4Digits: "" } }));
      expect(await provider.verifyPayment({ merchantReference: REF })).toMatchObject({ status: "pending", providerStatus: "successful_without_channel" });
    }
    respond(200, verifyBody({ channel: "bank_transfer" }));
    expect(await provider.verifyPayment({ merchantReference: REF })).toMatchObject({ status: "success" });
  });
  it("reports success from the wrong environment as an unconfirmed account", async () => {
    respond(200, verifyBody({ domain: "live" }));
    expect(await provider.verifyPayment({ merchantReference: REF })).toMatchObject({ status: "success", merchantAccountRef: "unconfirmed:domain-live" });
  });
  it("maps every documented status", async () => {
    for (const [status, expected] of [
      ["pending", "pending"],
      ["verification_pending", "pending"],
      ["failed", "failed"],
      ["abandoned", "failed"],
      ["reversed", "failed"],
      ["something_new", "unknown"],
    ] as const) {
      respond(200, verifyBody({ status }));
      expect(await provider.verifyPayment({ merchantReference: REF })).toMatchObject({ status: expected, providerStatus: status });
    }
  });
  it("never credits an answer about a different reference or an amount that is not whole kobo", async () => {
    respond(200, verifyBody({ transactionReference: "CDN-ZZZZ-ZZZZ-PAY1" }));
    expect(await provider.verifyPayment({ merchantReference: REF })).toMatchObject({ status: "unknown", providerStatus: "reference_mismatch" });
    respond(200, verifyBody({ amount: 10.555 }));
    expect(await provider.verifyPayment({ merchantReference: REF })).toMatchObject({ status: "unknown", providerStatus: "amount_unparseable" });
  });
  it("maps 404 to not_found and other failures to unavailable", async () => {
    respond(404, { status: false, message: "Invalid reference, transaction not found." });
    expect(await provider.verifyPayment({ merchantReference: REF })).toMatchObject({ status: "unknown", providerStatus: "not_found" });
    respond(500, { status: false });
    await expect(provider.verifyPayment({ merchantReference: REF })).rejects.toBeInstanceOf(ProviderUnavailableError);
    respond(200, { status: true, data: { unexpected: true } });
    await expect(provider.verifyPayment({ merchantReference: REF })).rejects.toBeInstanceOf(ProviderUnavailableError);
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("network down");
    }));
    await expect(provider.verifyPayment({ merchantReference: REF })).rejects.toBeInstanceOf(ProviderUnavailableError);
  });
});
