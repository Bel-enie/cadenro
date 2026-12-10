import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyTestEnv } from "./env";
import { resetDb, makeVendorFixture } from "./fixtures";

applyTestEnv();
const { q, closePool } = await import("@/lib/db");

beforeAll(resetDb);
afterAll(closePool);

describe("schema invariants enforced by PostgreSQL", () => {
  it("rejects a portion budget whose held + allocated exceeds total", async () => {
    const f = await makeVendorFixture({ portions: 2, slotUnits: 10 });
    await expect(
      q("update portion_budgets set held_portions = 2, allocated_portions = 1 where id = $1", [f.budgetIds[0]]),
    ).rejects.toMatchObject({ code: "23514" });
  });

  it("rejects pickup slot counters below zero", async () => {
    const f = await makeVendorFixture({ portions: 2, slotUnits: 1 });
    await expect(q("update pickup_slots set held_units = -1 where id = $1", [f.slotId])).rejects.toMatchObject({ code: "23514" });
  });

  it("makes audit logs append-only", async () => {
    await q("insert into audit_logs (actor_type, action, object_type) values ('SYSTEM', 'test', 'none')");
    await expect(q("update audit_logs set action = 'tampered'")).rejects.toMatchObject({ code: "42501" });
    await expect(q("delete from audit_logs")).rejects.toMatchObject({ code: "42501" });
  });

  it("refuses an order that is preparing without verified payment and allocation", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    await expect(
      q(
        `insert into orders (public_reference, student_id, vendor_id, service_day_id, slot_id, subtotal_kobo, total_kobo,
           fulfillment_state, promised_start, promised_end, policy_version, data_mode)
         select 'CDN-TEST-PREP', $1, $2, $3, $4, 100000, 100000, 'PREPARING', s.start_at, s.end_at, 1, 'demo'
         from pickup_slots s where s.id = $4`,
        [f.studentId, f.vendorId, f.serviceDayId, f.slotId],
      ),
    ).rejects.toMatchObject({ code: "23514" });
  });
});
