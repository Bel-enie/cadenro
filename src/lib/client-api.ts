"use client";

/** Browser-side fetch wrapper for /api/v1: unwraps the envelope and raises typed errors. */
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function api<T>(path: string, init: RequestInit & { idempotencyKey?: string; json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  let body = init.body;
  if (init.json !== undefined) {
    body = JSON.stringify(init.json);
    headers.set("Content-Type", "application/json");
  }
  if (init.idempotencyKey) headers.set("Idempotency-Key", init.idempotencyKey);
  let res: Response;
  try {
    res = await fetch(path, { ...init, body, headers, credentials: "same-origin", cache: "no-store" });
  } catch {
    throw new ApiError("NETWORK", "You appear to be offline. Check your connection and try again.", 0);
  }
  type Envelope = { data?: T; error?: { code: string; message: string; details?: unknown } };
  let payload: Envelope | null = null;
  try {
    payload = (await res.json()) as Envelope;
  } catch {
    payload = null;
  }
  if (!res.ok) throw new ApiError(payload?.error?.code ?? `HTTP_${res.status}`, payload?.error?.message ?? (res.statusText || "Request failed."), res.status, payload?.error?.details);
  return payload?.data as T;
}

export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError;
}
