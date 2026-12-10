import { config } from "@/lib/config";
import { mockProvider } from "./mock-provider";
import { novacAccountRef, novacProvider } from "./novac-provider";
import { ProviderUnavailableError, type PaymentProvider } from "./provider";

/** The provider customers check out with: the configured one. */
export function getPaymentProvider(): PaymentProvider {
  const mode = config().PAYMENT_MODE;
  if (mode === "mock") return mockProvider;
  return novacProvider(mode);
}

/** Stands in for a provider whose attempts exist in the database but whose mode is not configured right now. */
function unavailable(name: string, mode: string): PaymentProvider {
  const reason = `Payment attempts of ${name}/${mode} cannot be processed while PAYMENT_MODE=${config().PAYMENT_MODE}.`;
  return {
    name: name === "mock" ? "mock" : "novac",
    mode: config().PAYMENT_MODE,
    label: `${name} (not configured)`,
    isCheckoutUrlAllowed: () => false,
    createCheckout: async () => {
      throw new ProviderUnavailableError(reason);
    },
    verifyPayment: async () => {
      throw new ProviderUnavailableError(reason);
    },
  };
}

/**
 * The provider that owns an existing payment attempt, by the provider and mode stored on it. Sample orders settled by
 * the mock stay verifiable in a sandbox deployment, and a sandbox attempt is never re-checked against the mock. The
 * mock is only ever resolved with demo data; a pilot database cannot touch it.
 */
export function providerFor(provider: string, mode: string): PaymentProvider {
  const cfg = config();
  if (provider === "mock") {
    if (cfg.DATA_MODE !== "demo") throw new Error("mock payment attempts cannot exist outside demo data mode");
    return mockProvider;
  }
  if (provider === "novac" && (mode === "novac_sandbox" || mode === "novac_live")) {
    return cfg.PAYMENT_MODE === mode ? novacProvider(mode) : unavailable(provider, mode);
  }
  return unavailable(provider, mode);
}

/**
 * The payment-account reference kitchens are bound to under the configured provider. Novac checkouts settle to the
 * platform's Novac account until per-kitchen split settlement is configured, so every kitchen binds to that account.
 * Returns undefined for the mock, which binds free-form `mock-…` references.
 */
export function platformAccountRef(): string | undefined {
  const mode = config().PAYMENT_MODE;
  return mode === "mock" ? undefined : novacAccountRef(mode);
}

export { type PaymentProvider, type VerificationResult, type CheckoutRequest, ProviderUnavailableError, ProviderUncertainError, ProviderDuplicateReferenceError } from "./provider";
