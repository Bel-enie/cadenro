import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { resetDb } from "./fixtures";

/**
 * Account resolution for "Continue with Google" on a real PostgreSQL. Google itself is not involved: these tests
 * start from an already-checked profile (claim checks are unit-tested in tests/unit/google-oauth.test.ts).
 */
const { q, one, closePool } = await import("@/lib/db");
const { authenticate, findOrCreateGoogleUser, registerUser } = await import("@/lib/auth");

const profile = (over: Partial<{ sub: string; email: string; name: string }> = {}) => ({
  sub: "google-sub-1",
  email: "ada@example.com",
  name: "Ada Student",
  ...over,
});

beforeEach(resetDb);
afterAll(closePool);

describe("findOrCreateGoogleUser", () => {
  it("creates a password-less account on first sign-in and returns the same account afterwards", async () => {
    const first = await findOrCreateGoogleUser(profile());
    expect(first).toMatchObject({ ok: true, created: true });
    const again = await findOrCreateGoogleUser(profile({ email: "ada.new@example.com" }));
    expect(again).toEqual({ ok: true, userId: (first as { userId: string }).userId, created: false });
    const user = await one<{ password_hash: string | null; display_name: string; email: string }>(
      "select password_hash, display_name, email from users where id = $1",
      [(first as { userId: string }).userId],
    );
    expect(user).toEqual({ password_hash: null, display_name: "Ada Student", email: "ada@example.com" });
    const ident = await one<{ email: string }>("select email from user_identities where provider = 'google' and subject = 'google-sub-1'");
    expect(ident?.email).toBe("ada.new@example.com");
  });

  it("never opens a Google-only account with a password", async () => {
    await findOrCreateGoogleUser(profile());
    expect(await authenticate("ada@example.com", "")).toBeNull();
    expect(await authenticate("ada@example.com", "anything-at-all")).toBeNull();
  });

  it("refuses to take over an existing password account with the same email (no auto-link)", async () => {
    const owner = await registerUser({ email: "Ada@Example.com", password: "correct horse battery", displayName: "Ada" });
    expect(await findOrCreateGoogleUser(profile())).toEqual({ ok: false, reason: "exists" });
    expect(await one("select 1 from user_identities")).toBeUndefined();
    expect(await authenticate("ada@example.com", "correct horse battery")).toBe(owner);
  });

  it("refuses a disabled account", async () => {
    const first = await findOrCreateGoogleUser(profile());
    await q("update users set status = 'DISABLED' where id = $1", [(first as { userId: string }).userId]);
    expect(await findOrCreateGoogleUser(profile())).toEqual({ ok: false, reason: "disabled" });
  });

  it("converges concurrent first sign-ins for one Google account on a single user", async () => {
    // Several rounds: on a fast machine one request can miss the Google link and then see the new account by
    // email, which used to answer "exists" (first seen in CI). Each round is a different Google account.
    for (let round = 1; round <= 5; round++) {
      const who = profile({ sub: `google-sub-race-${round}`, email: `race${round}@example.com` });
      const results = await Promise.all(Array.from({ length: 6 }, () => findOrCreateGoogleUser(who)));
      const ids = new Set(results.map((r) => (r.ok ? r.userId : r.reason)));
      expect(ids.size).toBe(1);
      expect(results.filter((r) => r.ok && r.created)).toHaveLength(1);
    }
    const count = await one<{ n: number }>("select count(*)::int as n from users");
    expect(count?.n).toBe(5);
  });

  it("keeps different Google accounts apart even when one later reuses an address", async () => {
    const a = await findOrCreateGoogleUser(profile());
    const b = await findOrCreateGoogleUser(profile({ sub: "google-sub-2", email: "ada@example.com" }));
    expect(a.ok).toBe(true);
    expect(b).toEqual({ ok: false, reason: "exists" });
  });
});
