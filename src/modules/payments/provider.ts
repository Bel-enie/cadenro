import type { PaymentMode } from "@/lib/config";

/**
 * Cadenro's internal payment-provider contract (TRD §8). This is NOT Novac's external API.
 * The real Novac adapter does not exist yet: the official contract has not been obtained
 * (docs/novac-contract.md). Only the clearly-labelled mock implements this interface today.
 */

/** Validated base-10 integer kobo string. */
export type Minor = string;

export interface CheckoutRequest {
  orderId: string;
  merchantReference: string;
  merchantAccountRef: string;
  amountKobo: Minor;
  currency: "NGN";
  returnUrl: string;
  expiresAt: string;
  idempotencyKey: string;
}

export interface CheckoutResult {
  providerReference?: string;
  checkoutUrl: string;
  expiresAt?: string;
}

export type VerificationResult =
  | {
      status: "success";
      providerTransactionRef: string;
      merchantReference: string;
      merchantAccountRef: string;
      amountKobo: Minor;
      currency: string;
      verifiedAt: string;
    }
  | {
      status: "pending" | "failed" | "unknown";
      merchantReference: string;
      providerTransactionRef?: string;
      providerStatus?: string;
    };

export interface PaymentProvider {
  readonly name: "mock" | "novac";
  readonly mode: PaymentMode;
  /** Shown on every payment surface so nobody mistakes a simulation for money. */
  readonly label: string;
  createCheckout(input: CheckoutRequest): Promise<CheckoutResult>;
  verifyPayment(input: { merchantReference: string; providerReference?: string }): Promise<VerificationResult>;
}

export class ProviderUnavailableError extends Error {
  constructor(message = "The payment provider is unavailable right now.") {
    super(message);
    this.name = "ProviderUnavailableError";
  }
}

/** Thrown when a create call may or may not have reached the provider (timeout). Never retry blindly. */
export class ProviderUncertainError extends Error {
  constructor(message = "The payment provider did not answer in time; the checkout may or may not exist.") {
    super(message);
    this.name = "ProviderUncertainError";
  }
}
