import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { isUniqueViolation, one, q, withTx, type Tx } from "./db";
import { DomainError } from "./errors";

/**
 * Password + opaque session-token auth, server-validated on every request.
 * Passwords: scrypt (N=2^15, r=8, p=1) with a per-user random salt.
 * Sessions: 32 random bytes; only the SHA-256 of the token is stored.
 * Roles come from vendor_memberships / platform_roles rows, never from the client.
 */

const scrypt = (password: string, salt: Buffer, keylen: number, opts: ScryptOptions): Promise<Buffer> =>
  new Promise((resolve, reject) => scryptCb(password, salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key))));
const SCRYPT_N = 1 << 15;
const SESSION_TTL_DAYS = 14;
export const SESSION_COOKIE = "cadenro_session";

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 8 || password.length > 200) throw new DomainError("VALIDATION_ERROR", "Password must be 8–200 characters.");
  const salt = randomBytes(16);
  const key = (await scrypt(password.normalize("NFKC"), salt, 64, { N: SCRYPT_N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })) as Buffer;
  return `scrypt$${SCRYPT_N}$8$1$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, keyB64] = parts as [string, string, string, string, string, string];
  const salt = Buffer.from(saltB64, "base64url");
  const expected = Buffer.from(keyB64, "base64url");
  const actual = (await scrypt(password.normalize("NFKC"), salt, expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 64 * 1024 * 1024,
  })) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const tokenHash = (token: string) => createHash("sha256").update(token).digest();

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  sessionId: string;
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000);
  await q("insert into sessions (user_id, token_hash, expires_at) values ($1, $2, $3)", [userId, tokenHash(token), expiresAt]);
  return { token, expiresAt };
}

export async function getSessionUser(token: string | undefined): Promise<SessionUser | null> {
  if (!token || token.length > 128) return null;
  const row = await one<{ id: string; email: string; display_name: string; session_id: string }>(
    `select u.id, u.email, u.display_name, s.id as session_id
       from sessions s join users u on u.id = s.user_id
      where s.token_hash = $1 and s.revoked_at is null and s.expires_at > now() and u.status = 'ACTIVE'`,
    [tokenHash(token)],
  );
  return row ? { id: row.id, email: row.email, displayName: row.display_name, sessionId: row.session_id } : null;
}

export async function revokeSession(token: string): Promise<void> {
  await q("update sessions set revoked_at = now() where token_hash = $1 and revoked_at is null", [tokenHash(token)]);
}

export async function registerUser(input: { email: string; password: string; displayName: string }): Promise<string> {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new DomainError("VALIDATION_ERROR", "Enter a valid email address.");
  const displayName = input.displayName.trim();
  if (displayName.length < 1 || displayName.length > 80) throw new DomainError("VALIDATION_ERROR", "Enter a display name (1–80 characters).");
  const passwordHash = await hashPassword(input.password);
  try {
    const row = await one<{ id: string }>(
      "insert into users (email, password_hash, display_name) values ($1, $2, $3) returning id",
      [email, passwordHash, displayName],
    );
    return row!.id;
  } catch (err) {
    if ((err as { code?: string }).code === "23505") throw new DomainError("VALIDATION_ERROR", "An account with that email already exists.");
    throw err;
  }
}

export async function authenticate(email: string, password: string): Promise<string | null> {
  const row = await one<{ id: string; password_hash: string | null; status: string }>(
    "select id, password_hash, status from users where lower(email) = lower($1)",
    [email.trim()],
  );
  // Always run the hash comparison to keep timing similar for unknown emails. Accounts created through Google have
  // no password (null hash) and fall through to the dummy hash, so they can never be opened with a password.
  const ok = await verifyPassword(password, row?.password_hash ?? "scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAA");
  if (!row || !ok || row.status !== "ACTIVE") return null;
  return row.id;
}

// ---------------------------------------------------------------------------
// Sign in with Google
// ---------------------------------------------------------------------------
export type GoogleAccountResult =
  | { ok: true; userId: string; created: boolean }
  | { ok: false; reason: "exists" | "disabled" };

/**
 * Resolves a checked Google profile to a Cadenro account, keyed on Google's stable `sub`.
 *
 * - A known `sub` signs into its account (unless the account is disabled).
 * - An unknown `sub` whose email no Cadenro account uses gets a new password-less account.
 * - An unknown `sub` whose email already belongs to a Cadenro account is refused, not linked. Cadenro does not
 *   verify email ownership at password sign-up, so auto-linking would let someone who pre-registered a victim's
 *   address with a password keep access to the account the victim then uses through Google.
 *
 * Concurrent first sign-ins for the same Google account converge on one user (unique keys + retry).
 */
export async function findOrCreateGoogleUser(p: { sub: string; email: string; name: string }): Promise<GoogleAccountResult> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await withTx<GoogleAccountResult>(async (tx) => {
        const linked = await one<{ user_id: string; status: string }>(
          `select i.user_id, u.status from user_identities i join users u on u.id = i.user_id
            where i.provider = 'google' and i.subject = $1`,
          [p.sub],
          tx,
        );
        if (linked) {
          if (linked.status !== "ACTIVE") return { ok: false, reason: "disabled" };
          await q("update user_identities set last_used_at = now(), email = $2 where provider = 'google' and subject = $1", [p.sub, p.email], tx);
          return { ok: true, userId: linked.user_id, created: false };
        }
        // One statement, so a concurrent first sign-in that has just committed is seen with its Google link:
        // the account it created is this person's, not a password account that happens to share the email.
        const taken = await one<{ id: string; status: string; same_google: boolean }>(
          `select u.id, u.status,
                  exists (select 1 from user_identities i where i.user_id = u.id and i.provider = 'google' and i.subject = $2) as same_google
             from users u where lower(u.email) = lower($1)`,
          [p.email, p.sub],
          tx,
        );
        if (taken?.same_google) {
          if (taken.status !== "ACTIVE") return { ok: false, reason: "disabled" };
          return { ok: true, userId: taken.id, created: false };
        }
        if (taken) return { ok: false, reason: "exists" };
        const user = await one<{ id: string }>(
          "insert into users (email, password_hash, display_name) values ($1, null, $2) returning id",
          [p.email, p.name],
          tx,
        );
        await q("insert into user_identities (provider, subject, user_id, email) values ('google', $1, $2, $3)", [p.sub, user!.id, p.email], tx);
        return { ok: true, userId: user!.id, created: true };
      });
    } catch (err) {
      // Another request created the same account first; the next pass finds it.
      if (isUniqueViolation(err) && attempt < 2) continue;
      throw err;
    }
  }
}

// ---------------------------------------------------------------------------
// Authorization
// ---------------------------------------------------------------------------
export type VendorRole = "OWNER" | "MANAGER" | "KITCHEN" | "PICKUP";
export type PlatformRole = "SUPPORT" | "ADMIN";

export interface Membership {
  vendorId: string;
  role: VendorRole;
  vendorName: string;
  vendorSlug: string;
}

export async function listMemberships(userId: string, client?: Tx): Promise<Membership[]> {
  const rows = await q<{ vendor_id: string; role: VendorRole; name: string; slug: string }>(
    `select m.vendor_id, m.role, v.name, v.slug from vendor_memberships m join vendors v on v.id = m.vendor_id
      where m.user_id = $1 and m.status = 'ACTIVE' order by v.name`,
    [userId],
    client,
  );
  return rows.map((r) => ({ vendorId: r.vendor_id, role: r.role, vendorName: r.name, vendorSlug: r.slug }));
}

/** Of these kitchens, the one whose payment Cadenro verified most recently, or null if none has a paid order. */
export async function latestPaidVendorId(vendorIds: string[], client?: Tx): Promise<string | null> {
  if (vendorIds.length === 0) return null;
  const row = await one<{ vendor_id: string }>(
    `select vendor_id from orders where vendor_id = any($1::uuid[]) and payment_state = 'VERIFIED'
      order by verified_at desc nulls last, created_at desc limit 1`,
    [vendorIds],
    client,
  );
  return row?.vendor_id ?? null;
}

export async function getMembership(userId: string, vendorId: string, client?: Tx): Promise<Membership | null> {
  const row = await one<{ role: VendorRole; name: string; slug: string }>(
    `select m.role, v.name, v.slug from vendor_memberships m join vendors v on v.id = m.vendor_id
      where m.user_id = $1 and m.vendor_id = $2 and m.status = 'ACTIVE'`,
    [userId, vendorId],
    client,
  );
  return row ? { vendorId, role: row.role, vendorName: row.name, vendorSlug: row.slug } : null;
}

/** Throws FORBIDDEN unless the user has one of the allowed roles at this vendor. Returns the membership. */
export async function requireVendorRole(userId: string, vendorId: string, roles: readonly VendorRole[], client?: Tx): Promise<Membership> {
  const m = await getMembership(userId, vendorId, client);
  if (!m || !roles.includes(m.role)) throw new DomainError("FORBIDDEN", "You do not have permission to do that for this vendor.");
  return m;
}

export const MANAGERS: readonly VendorRole[] = ["OWNER", "MANAGER"];
export const KITCHEN: readonly VendorRole[] = ["OWNER", "MANAGER", "KITCHEN"];
export const PICKUP: readonly VendorRole[] = ["OWNER", "MANAGER", "PICKUP"];
export const ALL_STAFF: readonly VendorRole[] = ["OWNER", "MANAGER", "KITCHEN", "PICKUP"];

export async function platformRoles(userId: string, client?: Tx): Promise<PlatformRole[]> {
  const rows = await q<{ role: PlatformRole }>("select role from platform_roles where user_id = $1", [userId], client);
  return rows.map((r) => r.role);
}

export async function requirePlatformRole(userId: string, roles: readonly PlatformRole[] = ["SUPPORT", "ADMIN"], client?: Tx): Promise<PlatformRole[]> {
  const have = await platformRoles(userId, client);
  if (!have.some((r) => roles.includes(r))) throw new DomainError("FORBIDDEN", "Support or admin access is required.");
  return have;
}

// ---------------------------------------------------------------------------
// Rate limiting (fixed window, DB-backed so it works across instances)
// ---------------------------------------------------------------------------
export async function rateLimit(bucket: string, limit: number, windowSeconds: number): Promise<void> {
  const row = await one<{ hits: number }>(
    `insert into rate_limits (bucket, window_start, hits)
     values ($1, to_timestamp(floor(extract(epoch from now()) / $2) * $2), 1)
     on conflict (bucket, window_start) do update set hits = rate_limits.hits + 1
     returning hits`,
    [bucket, windowSeconds],
  );
  if ((row?.hits ?? 0) > limit) throw new DomainError("RATE_LIMITED", "Too many attempts. Please wait a moment and try again.", { retryable: true });
}
