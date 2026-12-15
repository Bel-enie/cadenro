import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeUser, resetDb } from "./fixtures";

/**
 * The sample reset (admin action, `npm run demo:reset`, and the deploy rebuild when the seed key changes) on a real
 * PostgreSQL: it must clear sample data without deleting people's accounts or signing them out.
 */

const { q, one, closePool } = await import("@/lib/db");
const { authenticate, createSession } = await import("@/lib/auth");
const { DEMO_ACCOUNTS, SAMPLE_KITCHENS, resetDemo, seedDemo } = await import("@/modules/demo/seed");
const { submitFeedback } = await import("@/modules/feedback");

const count = async (sql: string, params: unknown[] = []) => Number((await one<{ n: string }>(`select count(*)::text as n from (${sql}) x`, params))!.n);

describe("sample reset", () => {
  beforeAll(async () => {
    await resetDb();
    await seedDemo();
  }, 120_000);
  afterAll(async () => {
    await resetDb();
    await closePool();
  });

  it("clears sample orders but keeps accounts, sessions, roles and feedback, and restores sample passwords", async () => {
    const signedUp = await makeUser("signup");
    await createSession(signedUp);
    await q("update users set password_hash = 'changed-by-someone' where lower(email) = lower($1)", [DEMO_ACCOUNTS.student.email]);
    const studentBefore = await one<{ id: string }>("select id from users where lower(email) = lower($1)", [DEMO_ACCOUNTS.student.email]);
    const ordersBefore = await count("select id from orders");
    const usersBefore = await count("select id from users");
    expect(ordersBefore).toBeGreaterThan(0);
    await submitFeedback({ role: "STUDENT", tried: "ORDERED", overall: 4, wouldUse: "YES", improve: "Kept across resets" }, { ip: "203.0.113.50", userAgent: null, userId: signedUp });

    await resetDemo();

    expect(await count("select id from users")).toBe(usersBefore);
    expect(await count("select id from sessions where user_id = $1 and revoked_at is null", [signedUp])).toBe(1);
    expect(await authenticate(DEMO_ACCOUNTS.student.email, DEMO_ACCOUNTS.student.password)).toBe(studentBefore!.id);
    expect(await count("select role from platform_roles where role = 'ADMIN'")).toBe(1);
    // Feedback comes from real people, so a sample reset never erases it.
    expect(await count("select id from feedback_responses where improve = 'Kept across resets' and user_id = $1", [signedUp])).toBe(1);
    // Sample data was rebuilt, not accumulated: the same seed produces the same number of orders again.
    expect(await count("select id from orders")).toBe(ordersBefore);
    expect(await count("select id from vendors")).toBe(2 + SAMPLE_KITCHENS.length);
  }, 120_000); // the reset re-seeds, including five orders taken all the way to a review

  it("refuses while any kitchen is not marked as sample data, and erases nothing", async () => {
    await q("update vendors set is_demo = false where slug = 'sunrise-amala-spot'");
    const orders = await count("select id from orders");
    await expect(resetDemo()).rejects.toThrow(/not marked as sample/);
    expect(await count("select id from orders")).toBe(orders);
    expect(await count("select id from vendors")).toBe(2 + SAMPLE_KITCHENS.length);
  });
});
