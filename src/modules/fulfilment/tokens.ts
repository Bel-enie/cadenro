import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "@/lib/config";
import { one, q, type Tx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import type { OrderRow } from "@/modules/orders/common";

/**
 * Collection tokens (TRD §7.6). QR payload: `tokenId.exp.keyVersion.signature`, HMAC-SHA256, no PII.
 * Manual code: 10 Crockford-base32 chars derived from HMAC(secret, tokenId); only HMAC(secret, code) is stored.
 */

export const KEY_VERSION = 1;
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const MANUAL_CODE_LENGTH = 10;
const MIN_TOKEN_LIFETIME_MS = 30 * 60_000;

export interface TokenRow {
  id: string;
  order_id: string;
  vendor_id: string;
  issued_at: Date;
  expires_at: Date;
  revoked_at: Date | null;
  redeemed_at: Date | null;
  redeemed_by: string | null;
  key_version: number;
}

const secret = () => config().PICKUP_SIGNING_SECRET;

function sign(tokenId: string, expMs: number, keyVersion: number): string {
  return createHmac("sha256", secret()).update(`${tokenId}.${expMs}.${keyVersion}`).digest("base64url");
}

export function qrPayload(t: Pick<TokenRow, "id" | "expires_at" | "key_version">): string {
  const exp = t.expires_at.getTime();
  return `${t.id}.${exp}.${t.key_version}.${sign(t.id, exp, t.key_version)}`;
}

/** Deterministic manual code for a token id. Never stored in plain form. */
export function manualCodeFor(tokenId: string): string {
  const digest = createHmac("sha256", secret()).update(`manual:${tokenId}`).digest();
  let code = "";
  for (let i = 0; i < MANUAL_CODE_LENGTH; i++) code += CROCKFORD[digest[i]! % 32];
  return code;
}

export function manualCodeHash(code: string): Buffer {
  return createHmac("sha256", secret()).update(`lookup:${normaliseManualCode(code)}`).digest();
}

export function normaliseManualCode(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
}

export function formatManualCode(code: string): string {
  return `${code.slice(0, 5)}-${code.slice(5)}`;
}

/** Revokes any active token for the order and issues a fresh one. Caller holds the order lock. */
export async function issueToken(tx: Tx, order: OrderRow): Promise<TokenRow> {
  await q("update collection_tokens set revoked_at = now() where order_id = $1 and revoked_at is null and redeemed_at is null", [order.id], tx);
  const grace = await one<{ grace_minutes: number }>("select grace_minutes from vendors where id = $1", [order.vendor_id], tx);
  const expiresAt = new Date(Math.max(Date.now() + MIN_TOKEN_LIFETIME_MS, order.promised_end.getTime() + (grace?.grace_minutes ?? 15) * 60_000));
  for (let attempt = 0; attempt < 3; attempt++) {
    const idRow = await one<{ id: string }>("select gen_random_uuid() as id", [], tx);
    const id = idRow!.id;
    const hash = manualCodeHash(manualCodeFor(id));
    await q("savepoint issue_token", [], tx);
    try {
      const row = await one<TokenRow>(
        "insert into collection_tokens (id, order_id, vendor_id, expires_at, key_version, manual_code_hash) values ($1, $2, $3, $4, $5, $6) returning *",
        [id, order.id, order.vendor_id, expiresAt, KEY_VERSION, hash],
        tx,
      );
      await q("release savepoint issue_token", [], tx);
      return row!;
    } catch (err) {
      await q("rollback to savepoint issue_token", [], tx);
      if ((err as { code?: string }).code !== "23505") throw err; // manual-code collision: try a new id
    }
  }
  throw new Error("could not issue a unique collection token");
}

export type TokenLookup = { kind: "qr"; tokenId: string } | { kind: "manual"; hash: Buffer } | { kind: "invalid"; reason: "TOKEN_INVALID" | "TOKEN_EXPIRED" };

/** Parses either a QR payload or a manual code, verifying the signature and expiry for QR. */
export function parsePresentedCode(input: string): TokenLookup {
  const trimmed = input.trim();
  if (trimmed.length > 200) return { kind: "invalid", reason: "TOKEN_INVALID" };
  if (trimmed.includes(".")) {
    const parts = trimmed.split(".");
    if (parts.length !== 4) return { kind: "invalid", reason: "TOKEN_INVALID" };
    const [tokenId, expStr, kvStr, sig] = parts as [string, string, string, string];
    if (!/^[0-9a-f-]{36}$/.test(tokenId) || !/^\d{1,16}$/.test(expStr) || !/^\d{1,3}$/.test(kvStr)) return { kind: "invalid", reason: "TOKEN_INVALID" };
    const exp = Number(expStr);
    const expected = Buffer.from(sign(tokenId, exp, Number(kvStr)));
    const given = Buffer.from(sig);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { kind: "invalid", reason: "TOKEN_INVALID" };
    if (exp <= Date.now()) return { kind: "invalid", reason: "TOKEN_EXPIRED" };
    return { kind: "qr", tokenId };
  }
  const code = normaliseManualCode(trimmed);
  if (code.length !== MANUAL_CODE_LENGTH) return { kind: "invalid", reason: "TOKEN_INVALID" };
  return { kind: "manual", hash: manualCodeHash(code) };
}

export async function findToken(tx: Tx | undefined, lookup: TokenLookup, forUpdate = false): Promise<TokenRow | undefined> {
  if (lookup.kind === "invalid") return undefined;
  const suffix = forUpdate ? " for update" : "";
  return lookup.kind === "qr"
    ? one<TokenRow>(`select * from collection_tokens where id = $1${suffix}`, [lookup.tokenId], tx)
    : one<TokenRow>(`select * from collection_tokens where manual_code_hash = $1${suffix}`, [lookup.hash], tx);
}

export function assertTokenUsable(t: TokenRow, now = Date.now()): void {
  if (t.revoked_at) throw new DomainError("TOKEN_INVALID", "This code was replaced. Ask the customer to show their current code.");
  if (t.expires_at.getTime() <= now) throw new DomainError("TOKEN_EXPIRED", "This code has expired. The customer can refresh it from their order.");
}
