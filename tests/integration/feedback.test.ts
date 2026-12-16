import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { applyTestEnv } from "./env";
import { makeUser, makeVendorFixture, resetDb } from "./fixtures";

applyTestEnv();
const { q, one, closePool } = await import("@/lib/db");
const { createHold } = await import("@/modules/reservations");
const { startCheckout } = await import("@/modules/payments/checkout");
const { verifyAttempt } = await import("@/modules/payments/verify");
const { settleMockTransaction } = await import("@/modules/payments/mock-provider");
const feedback = await import("@/modules/feedback");

const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148";
let ipSeq = 0;
const freshIp = () => `198.51.100.${++ipSeq}`;
const from = (userId: string | null = null, ip = freshIp()) => ({ ip, userAgent: PHONE, userId });
const answer = (extra: Record<string, unknown> = {}) => ({ role: "STUDENT", tried: "ORDERED", overall: 5, wouldUse: "YES", ...extra });

async function staff(role: "SUPPORT" | "ADMIN") {
  const id = await makeUser(role.toLowerCase());
  await q("insert into platform_roles (user_id, role) values ($1, $2)", [id, role]);
  return id;
}

/** A staff account on the sample domain, like the public sample admin whose password is on the sign-in page. */
async function sampleStaff() {
  const row = await one<{ id: string }>(
    "insert into users (email, password_hash, display_name) values ($1, 'not-a-real-hash', 'Sample Support') returning id",
    [`support-${randomBytes(4).toString("hex")}@demo.cadenro.test`],
  );
  await q("insert into platform_roles (user_id, role) values ($1, 'ADMIN')", [row!.id]);
  return row!.id;
}

beforeAll(resetDb);
afterAll(closePool);

describe("feedback responses on PostgreSQL", () => {
  it("stores one response per submission, with the device class and a one-way source hash", async () => {
    const { id } = await feedback.submitFeedback(answer({ improve: "Show prep time", contact: "ada@example.test", quoteConsent: true, firstName: "Ada" }), from(null, "203.0.113.7"));
    const row = await one<{ device: string; source_hash: string; contact: string; status: string; user_id: string | null }>(
      "select device, source_hash, contact, status, user_id from feedback_responses where id = $1",
      [id],
    );
    expect(row).toMatchObject({ device: "PHONE", contact: "ada@example.test", status: "COUNTED", user_id: null });
    expect(row!.source_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row!.source_hash).not.toContain("203.0.113.7");
  });

  it("refuses the exact same response twice from the same place, but not the same answers from someone else", async () => {
    const ip = freshIp();
    await feedback.submitFeedback(answer({ liked: "Pickup code" }), from(null, ip));
    await expect(feedback.submitFeedback(answer({ liked: "Pickup code" }), from(null, ip))).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
    await expect(feedback.submitFeedback(answer({ liked: "Pickup code" }), from())).resolves.toHaveProperty("id");
  });

  it("limits each network address to five responses an hour", async () => {
    const ip = freshIp();
    for (let i = 1; i <= 5; i++) await feedback.submitFeedback(answer({ overall: (i % 5) + 1, improve: `note ${i}` }), from(null, ip));
    await expect(feedback.submitFeedback(answer({ improve: "sixth" }), from(null, ip))).rejects.toMatchObject({ code: "RATE_LIMITED" });
    expect(await q("select id from feedback_responses where improve = 'sixth'")).toHaveLength(0);
  });

  it("only support and admin staff can read, export or mark responses", async () => {
    const student = await makeUser("student");
    const { id } = await feedback.submitFeedback(answer({ improve: "private check" }), from(student));
    await expect(feedback.listFeedback(student)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(feedback.feedbackSummary(student)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(feedback.feedbackCsv(student)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(feedback.setFeedbackStatus(student, id, "EXCLUDED")).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await one<{ status: string }>("select status from feedback_responses where id = $1", [id]))!.status).toBe("COUNTED");

    const support = await staff("SUPPORT");
    expect((await feedback.listFeedback(support)).rows.some((r) => r.id === id && r.signedIn)).toBe(true);
    await expect(feedback.setFeedbackStatus(support, id, "DELETED")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(feedback.setFeedbackStatus(support, "00000000-0000-0000-0000-000000000000", "TEAM")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("counts only responses marked Counted, audits every change, and spots respondents with a verified order", async () => {
    await resetDb();
    const admin = await staff("ADMIN");
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const hold = await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 1, menuVersion: 1 }] }, randomBytes(8).toString("hex"));
    const checkout = await startCheckout(f.studentId, hold.orderId, randomBytes(8).toString("hex"));
    await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
    await verifyAttempt(checkout.merchantReference, { type: "SYSTEM", id: null }, "poll");

    const tester = await feedback.submitFeedback(answer({ overall: 4, ease: 5, trust: 3, usualWait: "15_30", soldOut: "OFTEN", quoteConsent: true, liked: "Fast" }), from(f.studentId));
    await feedback.submitFeedback(answer({ role: "KITCHEN", tried: "BROWSED", overall: 2, wouldUse: "MAYBE", kitchenLeftovers: "SOMETIMES", preordersHelp: "YES" }), from());
    const team = await feedback.submitFeedback(answer({ overall: 5, improve: "our own test" }), from());
    const junk = await feedback.submitFeedback(answer({ role: "OTHER", overall: 1, wouldUse: "NO", improve: "asdf" }), from());

    await feedback.setFeedbackStatus(admin, team.id, "TEAM");
    await feedback.setFeedbackStatus(admin, junk.id, "EXCLUDED");
    await feedback.setFeedbackStatus(admin, junk.id, "EXCLUDED"); // no change, no second audit entry

    const s = await feedback.feedbackSummary(admin);
    expect(s.totals).toEqual({ COUNTED: 2, TEAM: 1, EXCLUDED: 1 });
    expect(s.byRole).toEqual({ STUDENT: 1, KITCHEN: 1, ORGANISER: 0, OTHER: 0 });
    expect(s.ratings.overall).toEqual({ average: 3, count: 2 });
    expect(s.ratings.ease).toEqual({ average: 5, count: 1 });
    expect(s.wouldUse).toEqual({ YES: 1, MAYBE: 1, NO: 0 });
    expect(s.usualWait["15_30"]).toBe(1);
    expect(s.kitchenLeftovers.SOMETIMES).toBe(1);
    expect(s.devices.PHONE).toBe(2);
    expect(s).toMatchObject({ signedIn: 1, verifiedOrder: 1, quotable: 1 });

    const { access, rows } = await feedback.listFeedback(admin);
    expect(access).toBe("FULL");
    expect(rows.find((r) => r.id === tester.id)).toMatchObject({ verifiedOrder: true, signedIn: true });
    const audits = await q<{ object_id: string; metadata: { from: string; to: string } }>("select object_id, metadata from audit_logs where action = 'feedback.status' order by recorded_at, id");
    expect(audits.map((a) => [a.object_id, a.metadata.to])).toEqual([
      [team.id, "TEAM"],
      [junk.id, "EXCLUDED"],
    ]);

    const csv = await feedback.feedbackCsv(admin);
    const [header, ...lines] = csv.split("\r\n");
    expect(header).toContain("created_at_utc,status,role");
    expect(header).not.toContain("source_hash");
    expect(lines).toHaveLength(4);
  });

  it("shows on /project only answers the team chose that count, have a comment and consent, with the first name only", async () => {
    await resetDb();
    const admin = await staff("ADMIN");
    const quotable = await feedback.submitFeedback(answer({ liked: "Paid ahead, collected on time", quoteConsent: true, firstName: "Ada Lovelace", contact: "ada@example.test" }), from());
    const noConsent = await feedback.submitFeedback(answer({ liked: "Keep this private" }), from());
    const noComment = await feedback.submitFeedback(answer({ quoteConsent: true, wouldUse: "MAYBE" }), from());

    expect(await feedback.publicFeedback()).toMatchObject({ quotes: [], counted: 3, wouldUse: { YES: 2, MAYBE: 1, NO: 0 } });
    await expect(feedback.setFeedbackPublished(admin, noConsent.id, true)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(feedback.setFeedbackPublished(admin, noComment.id, true)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(feedback.setFeedbackPublished(await sampleStaff(), quotable.id, true)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(q("update feedback_responses set published_at = now() where id = $1", [noConsent.id])).rejects.toMatchObject({ code: "23514" });

    await feedback.setFeedbackPublished(admin, quotable.id, true);
    const shown = await feedback.publicFeedback();
    expect(shown.quotes).toEqual([
      { id: quotable.id, firstName: "Ada", role: "STUDENT", createdAt: expect.any(String), overall: 5, liked: "Paid ahead, collected on time", improve: null },
    ]);
    expect(JSON.stringify(shown)).not.toContain("ada@example.test");
    expect((await feedback.listFeedback(admin)).rows.find((r) => r.id === quotable.id)?.published).toBe(true);

    // Marked as the team's own answer: it leaves the page and the totals in the same step.
    await feedback.setFeedbackStatus(admin, quotable.id, "TEAM");
    expect(await feedback.publicFeedback()).toMatchObject({ quotes: [], counted: 2 });
    expect((await feedback.listFeedback(admin)).rows.find((r) => r.id === quotable.id)?.published).toBe(false);
    const actions = await q<{ action: string }>("select action from audit_logs where object_id = $1 order by recorded_at, id", [quotable.id]);
    expect(actions.map((a) => a.action)).toEqual(["feedback.publish", "feedback.status"]);
  });

  it("lets the team correct the name shown with an answer, audited, without touching the answer", async () => {
    await resetDb();
    const admin = await staff("ADMIN");
    const a = await feedback.submitFeedback(answer({ liked: "Order ahead works", quoteConsent: true, firstName: "Beloved" }), from());
    await feedback.setFeedbackPublished(admin, a.id, true);

    await expect(feedback.setFeedbackName(await sampleStaff(), a.id, "Covenant")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(feedback.setFeedbackName(admin, a.id, "   ")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(feedback.setFeedbackName(admin, a.id, "x".repeat(41))).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    await feedback.setFeedbackName(admin, a.id, "  Covenant  ");
    await feedback.setFeedbackName(admin, a.id, "Covenant"); // unchanged: no second audit entry
    const [quote] = (await feedback.publicFeedback()).quotes;
    expect(quote).toMatchObject({ id: a.id, firstName: "Covenant", liked: "Order ahead works" });
    const logs = await q<{ action: string; metadata: { from: string; to: string } }>(
      "select action, metadata from audit_logs where object_id = $1 and action = 'feedback.rename'",
      [a.id],
    );
    expect(logs).toEqual([{ action: "feedback.rename", metadata: { from: "Beloved", to: "Covenant" } }]);
  });

  it("does not credit a verified order to someone who answered while signed in to a shared sample account", async () => {
    await resetDb();
    const admin = await staff("ADMIN");
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const hold = await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 1, menuVersion: 1 }] }, randomBytes(8).toString("hex"));
    const checkout = await startCheckout(f.studentId, hold.orderId, randomBytes(8).toString("hex"));
    await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
    await verifyAttempt(checkout.merchantReference, { type: "SYSTEM", id: null }, "poll");
    await q("update users set email = $2 where id = $1", [f.studentId, `student-${randomBytes(4).toString("hex")}@demo.cadenro.test`]);

    const { id } = await feedback.submitFeedback(answer({ tried: "BROWSED", liked: "Looked around" }), from(f.studentId));
    const { rows } = await feedback.listFeedback(admin);
    expect(rows.find((r) => r.id === id)).toMatchObject({ signedIn: true, sampleAccount: true, verifiedOrder: false });
    expect(await feedback.feedbackSummary(admin)).toMatchObject({ signedIn: 1, sampleAccount: 1, verifiedOrder: 0 });
    const [header, line] = (await feedback.feedbackCsv(admin)).split("\r\n");
    expect(header).toContain("signed_in,sample_account,verified_order");
    expect(line).toMatch(/,yes,yes,no$/);
  });

  it("a public sample staff account sees totals and quotable responses only, never contact details, and changes nothing", async () => {
    await resetDb();
    const sample = await sampleStaff();
    const quotable = await feedback.submitFeedback(answer({ liked: "Quick", firstName: "Ada", contact: "ada@example.test", quoteConsent: true }), from());
    const privateOne = await feedback.submitFeedback(answer({ improve: "Not for quoting", firstName: "Bayo", contact: "0800 000 0000" }), from());

    const { access, rows } = await feedback.listFeedback(sample);
    expect(access).toBe("SAMPLE");
    expect(rows.map((r) => r.id)).toEqual([quotable.id]);
    expect(rows[0]).toMatchObject({ firstName: "Ada", liked: "Quick", contact: null });
    expect(JSON.stringify(rows)).not.toMatch(/Bayo|0800|ada@example/);

    expect((await feedback.feedbackSummary(sample)).totals.COUNTED).toBe(2);
    await expect(feedback.setFeedbackStatus(sample, privateOne.id, "EXCLUDED")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(feedback.feedbackCsv(sample)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await one<{ status: string }>("select status from feedback_responses where id = $1", [privateOne.id]))!.status).toBe("COUNTED");
  });

  it("exports a header-only CSV when there are no responses, and keeps formulas inert", async () => {
    await resetDb();
    const admin = await staff("ADMIN");
    expect(await feedback.feedbackCsv(admin)).toMatch(/^created_at_utc,status,role,.*verified_order\r\n$/);
    await feedback.submitFeedback(answer({ improve: "=HYPERLINK(\"http://evil.example\")" }), from());
    expect(await feedback.feedbackCsv(admin)).toContain(`"'=HYPERLINK(""http://evil.example"")"`);
  });
});
