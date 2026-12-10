/** Typed domain errors mapped to HTTP status codes (TRD §9). Messages are safe to show to users. */
export const ERROR_STATUS = {
  VALIDATION_ERROR: 422,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CAPACITY_CONFLICT: 409,
  PRICE_CHANGED: 409,
  HOLD_EXPIRED: 409,
  IDEMPOTENCY_CONFLICT: 409,
  INVALID_TRANSITION: 409,
  STALE_VERSION: 409,
  PAYMENT_PENDING: 409,
  PAYMENT_UNCERTAIN: 409,
  ALREADY_COLLECTED: 409,
  TOKEN_INVALID: 422,
  TOKEN_EXPIRED: 422,
  RATE_LIMITED: 429,
  PROVIDER_UNAVAILABLE: 503,
  INTERNAL: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export class DomainError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "DomainError";
  }
  get status(): number {
    return ERROR_STATUS[this.code];
  }
}

export const isDomainError = (e: unknown): e is DomainError => e instanceof DomainError;
