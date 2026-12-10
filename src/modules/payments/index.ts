import { config, NOVAC_ADAPTER_IMPLEMENTED } from "@/lib/config";
import { mockProvider } from "./mock-provider";
import type { PaymentProvider } from "./provider";

/** Resolves the configured provider. Novac modes are refused until the documented adapter exists. */
export function getPaymentProvider(): PaymentProvider {
  const mode = config().PAYMENT_MODE;
  if (mode === "mock") return mockProvider;
  if (!NOVAC_ADAPTER_IMPLEMENTED) {
    throw new Error(`PAYMENT_MODE=${mode} requires the Novac adapter, which is BLOCKED on the official API contract (docs/novac-contract.md).`);
  }
  throw new Error("unreachable: Novac adapter flagged implemented but not wired");
}

export { type PaymentProvider, type VerificationResult, type CheckoutRequest, ProviderUnavailableError, ProviderUncertainError } from "./provider";
