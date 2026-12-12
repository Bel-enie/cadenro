import { randomBytes } from "node:crypto";
import { one, q } from "@/lib/db";
import { config } from "@/lib/config";
import {
  ProviderUnavailableError,
  ProviderUncertainError,
  type CheckoutRequest,
  type CheckoutResult,
  type PaymentProvider,
  type VerificationResult,
} from "./provider";

/**
 * MOCK PAYMENT PROVIDER: a local simulation for demo mode and automated tests.
 * It never moves money, never talks to Novac, and its state lives in `mock_provider_transactions`.
 * Every surface that touches it must display the "Mock payments" badge.
 */

export interface MockBehaviour {
  /** Simulate a provider outage: all calls throw ProviderUnavailableError. */
  outage: boolean;
  /** Simulate a lost response on create: the transaction is created but the call throws ProviderUncertainError. */
  timeoutOnCreate: boolean;
  /** Simulate a slow provider: create waits this long before the transaction exists (as a real network call does). */
  createDelayMs: number;
}

const behaviour: MockBehaviour = { outage: false, timeoutOnCreate: false, createDelayMs: 0 };

/** Test/dev hook. */
export function setMockBehaviour(next: Partial<MockBehaviour>): void {
  Object.assign(behaviour, next);
}

export const mockProvider: PaymentProvider = {
  name: "mock",
  mode: "mock",
  label: "Mock payments (demo only, no real money)",

  isCheckoutUrlAllowed(url: string): boolean {
    return url.startsWith(`${config().APP_URL}/mock-checkout/`);
  },

  async createCheckout(input: CheckoutRequest): Promise<CheckoutResult> {
    if (behaviour.outage) throw new ProviderUnavailableError();
    if (behaviour.createDelayMs > 0) await new Promise((r) => setTimeout(r, behaviour.createDelayMs));
    const providerRef = `MOCK-${randomBytes(6).toString("hex").toUpperCase()}`;
    const row = await one<{ provider_ref: string }>(
      `insert into mock_provider_transactions (merchant_reference, provider_ref, merchant_account_ref, amount_kobo, currency, status)
       values ($1, $2, $3, $4, $5, 'pending')
       on conflict (merchant_reference) do update set updated_at = now()
       returning provider_ref`,
      [input.merchantReference, providerRef, input.merchantAccountRef, input.amountKobo, input.currency],
    );
    if (behaviour.timeoutOnCreate) throw new ProviderUncertainError();
    return {
      providerReference: row!.provider_ref,
      checkoutUrl: `${config().APP_URL}/mock-checkout/${encodeURIComponent(input.merchantReference)}`,
      expiresAt: input.expiresAt,
    };
  },

  async verifyPayment({ merchantReference }): Promise<VerificationResult> {
    if (behaviour.outage) throw new ProviderUnavailableError();
    const row = await one<{
      provider_ref: string;
      merchant_account_ref: string;
      status: "pending" | "success" | "failed";
      paid_amount_kobo: string | null;
      paid_currency: string | null;
      updated_at: Date;
    }>(
      "select provider_ref, merchant_account_ref, status, paid_amount_kobo, paid_currency, updated_at from mock_provider_transactions where merchant_reference = $1",
      [merchantReference],
    );
    if (!row) return { status: "unknown", merchantReference, providerStatus: "not_found" };
    if (row.status === "success") {
      return {
        status: "success",
        providerTransactionRef: row.provider_ref,
        merchantReference,
        merchantAccountRef: row.merchant_account_ref,
        amountKobo: row.paid_amount_kobo!,
        currency: row.paid_currency!,
        verifiedAt: row.updated_at.toISOString(),
      };
    }
    return { status: row.status, merchantReference, providerTransactionRef: row.provider_ref, providerStatus: row.status };
  },
};

export interface MockSettlement {
  outcome: "success" | "failed" | "pending";
  /** Fixture: pay a different amount than quoted (amount-mismatch scenario). */
  paidAmountKobo?: string;
  /** Fixture: pay into a different merchant account (merchant-mismatch scenario). */
  merchantAccountRef?: string;
}

/** Simulates the customer completing (or abandoning) the mock checkout. Demo data only: it must never touch a pilot database. */
export async function settleMockTransaction(merchantReference: string, s: MockSettlement): Promise<boolean> {
  if (config().DATA_MODE !== "demo") throw new Error("mock settlement is only available with demo data");
  const rows = await q(
    `update mock_provider_transactions
        set status = $2,
            paid_amount_kobo = case when $2 = 'success' then coalesce($3::bigint, amount_kobo) else null end,
            paid_currency = case when $2 = 'success' then currency else null end,
            merchant_account_ref = coalesce($4, merchant_account_ref),
            updated_at = now()
      where merchant_reference = $1
      returning merchant_reference`,
    [merchantReference, s.outcome, s.paidAmountKobo ?? null, s.merchantAccountRef ?? null],
  );
  return rows.length === 1;
}

export async function getMockTransaction(merchantReference: string) {
  return one<{ merchant_reference: string; amount_kobo: string; currency: string; status: string }>(
    "select merchant_reference, amount_kobo, currency, status from mock_provider_transactions where merchant_reference = $1",
    [merchantReference],
  );
}
