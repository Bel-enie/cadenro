import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { resetDb } from "./fixtures";

/** Deploy-time ADMIN grants (scripts/prepare-deploy.ts) on a real PostgreSQL. */
const { one, closePool } = await import("@/lib/db");
const { findOrCreateGoogleUser, registerUser } = await import("@/lib/auth");
const { grantAdminsFromSetting, parseGrantEmails } = await import("@/modules/support/staff-grants");

beforeEach(resetDb);
afterAll(closePool);

const roles = async (userId: string) =>
  (await one<{ n: number }>("select count(*)::int as n from platform_roles where user_id = $1 and role = 'ADMIN'", [userId]))?.n;

describe("grantAdminsFromSetting", () => {
  it("parses a comma-separated list, trimming and de-duplicating case-insensitively", () => {
    expect(parseGrantEmails(undefined)).toEqual([]);
    expect(parseGrantEmails(" A@x.com, a@X.com ,,b@y.com ")).toEqual(["a@x.com", "b@y.com"]);
  });

  it("grants ADMIN once to an account that signed in with Google, and audits it", async () => {
    const r = await findOrCreateGoogleUser({ sub: "team-sub", email: "team@example.com", name: "Team" });
    const userId = (r as { userId: string }).userId;
    expect(await grantAdminsFromSetting("Team@Example.com")).toEqual({ granted: 1, already: 0, notFound: 0, refused: 0 });
    expect(await grantAdminsFromSetting("team@example.com")).toEqual({ granted: 0, already: 1, notFound: 0, refused: 0 });
    expect(await roles(userId)).toBe(1);
    const log = await one<{ n: number }>(
      "select count(*)::int as n from audit_logs where action = 'platform_role.grant' and object_id = $1 and metadata->>'via' = 'deploy'",
      [userId],
    );
    expect(log?.n).toBe(1);
  });

  it("never grants to a password-only account, an unknown email or a sample address", async () => {
    const pw = await registerUser({ email: "someone@example.com", password: "correct horse battery", displayName: "Someone" });
    const g = await grantAdminsFromSetting("someone@example.com, nobody@example.com, admin@demo.cadenro.test, not-an-email");
    expect(g).toEqual({ granted: 0, already: 0, notFound: 2, refused: 2 });
    expect(await roles(pw)).toBe(0);
    expect(await one("select 1 from platform_roles")).toBeUndefined();
  });
});
