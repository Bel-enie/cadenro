import { createHmac } from "node:crypto";
import { z } from "zod";
import { config, type PaymentMode } from "@/lib/config";
import { toKobo } from "@/lib/money";
import {
  ProviderDuplicateReferenceError,
  ProviderUnavailableError,
  ProviderUncertainError,
  type CheckoutRequest,
  type CheckoutResult,
  type PaymentProvider,
  type VerificationResult,
} from "./provider";

/**
 * NOVAC adapter. It implements only operations documented at developer.novacpayment.com (read 10–11 December 2026;
 * the quoted contract and the observed sandbox behaviour are in docs/NOVAC_INTEGRATION.md):
 *
 *   POST /api/v1/initiate               public key   -> hosted checkout address (data.paymentRedirectUrl)
 *   GET  /api/v1/checkout/{ref}/verify  secret key   -> status, amount, currency, domain, id, checkoutMetadata
 *
 * Test and live share one base URL; the key decides the environment and the response says which one ("domain").
 * The REST API takes and returns decimal naira ("main unit"); Cadenro stores integer kobo, so conversion is exact or
 * the amount is refused. Webhooks are unsigned by the documentation, so they only ever trigger this verify call.
 *
 * Merchant binding. The verify response names no merchant account, and in the test environment the verify endpoint
 * was observed to answer without checking the key. So a "successful" answer is only credited when its checkout
 * metadata carries the per-attempt nonce Cadenro's server put there at initiation (an HMAC nobody else can compute).
 * Anything else is reported as an unconfirmed account and quarantined by the verifier, never credited.
 */

const TIMEOUT_MS = 8_000;
/** Hosted checkout addresses seen in the documentation and the sandbox: https://checkout.novacpayment.com/pay/… and https://www.app.novacpayment.com/pay/…. */
const CHECKOUT_URL = /^https:\/\/([a-z0-9-]+\.)*novacpayment\.com\//i;
/** Documented: "reference length must be between 16 and 50". Character set is not documented; we only ever send URL-safe ones. */
const REFERENCE = /^[A-Za-z0-9_-]{16,50}$/;
const VERIFY_STATUSES = ["pending", "verification_pending", "successful", "failed", "abandoned", "reversed"] as const;

/** From the documentation's Testing page; shown on the checkout page in sandbox mode so testers need not look it up. */
export const NOVAC_TEST_CARD = { number: "5555 5555 5555 4444", expiry: "12/30", cvc: "123", pin: "1234", otp: "any 6 digits" } as const;

type NovacMode = Extract<PaymentMode, "novac_sandbox" | "novac_live">;

/** The payment-account reference a kitchen is bound to when it settles through the platform's Novac account. */
export const novacAccountRef = (mode: NovacMode): string => `novac:${mode === "novac_live" ? "live" : "test"}:platform-account`;

/** Integer kobo string -> decimal naira as Novac's REST API expects it (150050 kobo = 1500.50 naira). */
export function koboToNaira(kobo: string): number {
  const k = toKobo(kobo);
  return Number(`${k / 100n}.${(k % 100n).toString().padStart(2, "0")}`);
}

/** Decimal naira as returned by Novac -> integer kobo, or null when it is not a whole number of kobo (never guess). */
export function nairaToKobo(amount: number): bigint | null {
  if (!Number.isFinite(amount) || amount < 0 || amount > 1e13) return null;
  const fixed = amount.toFixed(2);
  if (Math.abs(Number(fixed) - amount) > 1e-9) return null;
  const [whole, frac] = fixed.split(".");
  return BigInt(whole!) * 100n + BigInt(frac!);
}

/** Per-attempt nonce sent in the checkout metadata and required back on verification. */
export function checkoutNonce(merchantReference: string): string {
  return createHmac("sha256", config().PICKUP_SIGNING_SECRET).update(`cadenro:novac-checkout:${merchantReference}`).digest("hex").slice(0, 32);
}

export const isNovacCheckoutUrl = (url: string): boolean => CHECKOUT_URL.test(url);

const initiateOk = z.object({ status: z.literal(true), data: z.looseObject({ transactionReference: z.string(), paymentRedirectUrl: z.string() }) });
const failureBody = z.looseObject({ status: z.boolean().optional(), message: z.string().optional() });
const verifyOk = z.object({
  status: z.literal(true),
  data: z.looseObject({
    status: z.string(),
    id: z.union([z.number(), z.string()]).nullish(),
    transactionReference: z.string(),
    amount: z.number(),
    currency: z.string(),
    domain: z.string().nullish(),
    channel: z.string().nullish(),
    checkoutMetadata: z.string().nullish(),
  }),
});

interface HttpResult {
  status: number;
  body: unknown;
}

async function call(method: "GET" | "POST", path: string, key: string, body: unknown, onTimeout: "uncertain" | "unavailable"): Promise<HttpResult> {
  const base = config().NOVAC_API_BASE_URL.replace(/\/$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
      cache: "no-store",
    });
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    return { status: res.status, body: parsed };
  } catch (err) {
    // A create that timed out may still have reached Novac ("Novac may still have created your payment").
    if (err instanceof Error && err.name === "AbortError" && onTimeout === "uncertain") throw new ProviderUncertainError();
    throw new ProviderUnavailableError();
  } finally {
    clearTimeout(timer);
  }
}

/** Reads the nonce back out of Novac's `checkoutMetadata` echo (a JSON string Novac re-serialises). */
function nonceFromMetadata(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { cadenro?: { nonce?: unknown } } | null;
    const nonce = parsed?.cadenro?.nonce;
    return typeof nonce === "string" ? nonce : null;
  } catch {
    return null;
  }
}

function names(customer: CheckoutRequest["customer"]): { firstName: string; lastName: string } {
  return { firstName: customer.firstName.trim().slice(0, 80) || "Cadenro", lastName: customer.lastName.trim().slice(0, 80) || "Customer" };
}

const cache = new Map<NovacMode, PaymentProvider>();

export function novacProvider(mode: NovacMode): PaymentProvider {
  const cached = cache.get(mode);
  if (cached) return cached;
  const expectedDomain = mode === "novac_live" ? "live" : "test";
  const accountRef = novacAccountRef(mode);

  const provider: PaymentProvider = {
    name: "novac",
    mode,
    label: mode === "novac_live" ? "Novac" : "Novac (test environment, no real money)",

    isCheckoutUrlAllowed: isNovacCheckoutUrl,

    async createCheckout(input: CheckoutRequest): Promise<CheckoutResult> {
      const cfg = config();
      if (!REFERENCE.test(input.merchantReference)) throw new Error(`merchant reference ${input.merchantReference} does not meet Novac's 16–50 character rule`);
      if (input.currency !== "NGN") throw new Error("the Novac checkout is configured for NGN only");
      const body = {
        transactionReference: input.merchantReference,
        amount: koboToNaira(input.amountKobo),
        currency: "NGN",
        redirectUrl: input.returnUrl,
        metaData: JSON.stringify({ cadenro: { order: input.publicReference, nonce: checkoutNonce(input.merchantReference) } }),
        checkoutCustomerData: { email: input.customer.email, ...names(input.customer) },
        checkoutCustomizationData: { paymentDescription: `Cadenro order ${input.publicReference}`.slice(0, 255), checkoutModalTitle: "Cadenro" },
      };
      const res = await call("POST", "/api/v1/initiate", cfg.NOVAC_PUBLIC_KEY!, body, "uncertain");
      if (res.status === 200) {
        const parsed = initiateOk.safeParse(res.body);
        if (!parsed.success || parsed.data.data.transactionReference !== input.merchantReference || !isNovacCheckoutUrl(parsed.data.data.paymentRedirectUrl)) {
          console.error(`[novac] initiate returned an unexpected body for ${input.merchantReference}`);
          throw new ProviderUnavailableError("The payment provider returned an unexpected response.");
        }
        return { checkoutUrl: parsed.data.data.paymentRedirectUrl, expiresAt: input.expiresAt };
      }
      const message = failureBody.safeParse(res.body).data?.message ?? "";
      // Observed in the sandbox: {"status":false,"message":"Transaction record exist"}; documented: "Duplicate transaction reference."
      if (res.status === 400 && /exist|duplicate/i.test(message)) throw new ProviderDuplicateReferenceError();
      console.error(`[novac] initiate failed for ${input.merchantReference}: http ${res.status} ${message.slice(0, 120)}`);
      throw new ProviderUnavailableError();
    },

    async verifyPayment({ merchantReference }): Promise<VerificationResult> {
      const cfg = config();
      const res = await call("GET", `/api/v1/checkout/${encodeURIComponent(merchantReference)}/verify`, cfg.NOVAC_SECRET_KEY!, undefined, "unavailable");
      if (res.status === 404) return { status: "unknown", merchantReference, providerStatus: "not_found" };
      if (res.status !== 200) {
        console.error(`[novac] verify failed for ${merchantReference}: http ${res.status}`);
        throw new ProviderUnavailableError();
      }
      const parsed = verifyOk.safeParse(res.body);
      if (!parsed.success) {
        console.error(`[novac] verify returned an unexpected body for ${merchantReference}`);
        throw new ProviderUnavailableError("The payment provider returned an unexpected response.");
      }
      const d = parsed.data.data;
      const providerTransactionRef = d.id !== undefined && d.id !== null && String(d.id) !== "" ? `novac-${d.id}` : `novac-ref-${merchantReference}`;
      if (d.transactionReference !== merchantReference) return { status: "unknown", merchantReference, providerTransactionRef, providerStatus: "reference_mismatch" };
      const raw = d.status.toLowerCase();
      if (!(VERIFY_STATUSES as readonly string[]).includes(raw)) return { status: "unknown", merchantReference, providerTransactionRef, providerStatus: raw.slice(0, 40) };
      if (raw === "pending" || raw === "verification_pending") return { status: "pending", merchantReference, providerTransactionRef, providerStatus: raw };
      if (raw !== "successful") return { status: "failed", merchantReference, providerTransactionRef, providerStatus: raw };
      // A payment names the channel it was made through ("The payment channel used for the transaction (e.g. card,
      // bank_transfer)"). Novac's test environment also reports checkouts nobody paid as "successful", with an empty
      // channel, no card details and no fee (CDN-8RKS-3WK9-PAY1, 11 December 2026). "Successful" without a channel is
      // therefore not proof of payment: it stays pending, is re-checked, and never pays the order.
      if (!(d.channel ?? "").trim()) return { status: "pending", merchantReference, providerTransactionRef, providerStatus: "successful_without_channel" };

      const kobo = nairaToKobo(d.amount);
      if (kobo === null) return { status: "unknown", merchantReference, providerTransactionRef, providerStatus: "amount_unparseable" };
      // Successful money is never dropped: if the environment or the checkout's origin cannot be confirmed, the verifier
      // quarantines it with a support case (merchant account "unconfirmed") instead of crediting it.
      const domain = (d.domain ?? "").toLowerCase();
      const nonceOk = nonceFromMetadata(d.checkoutMetadata) === checkoutNonce(merchantReference);
      const merchantAccountRef = domain !== expectedDomain ? `unconfirmed:domain-${domain || "missing"}` : !nonceOk ? "unconfirmed:checkout-metadata" : accountRef;
      return {
        status: "success",
        providerTransactionRef,
        merchantReference,
        merchantAccountRef,
        amountKobo: kobo.toString(),
        currency: d.currency.toUpperCase(),
        verifiedAt: new Date().toISOString(),
      };
    },
  };
  cache.set(mode, provider);
  return provider;
}
