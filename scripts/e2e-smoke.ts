/**
 * Cross-role end-to-end smoke test over HTTP against a running Cadenro server (TRD T35 + route checks T01).
 * Sample (demo) data only: uses the seeded sample accounts. The payment step follows the server's payment mode:
 * - mock: settles through the labelled simulated checkout, plus a wrong-amount fixture.
 * - novac_sandbox: a REAL checkout in Novac's test environment, paid with the documented success test card through
 *   Novac's documented custom-checkout endpoint (POST /api/v1/card-payment, public test key only), then verified by
 *   Cadenro. A second checkout is left unpaid: Novac's test environment answers "successful" for it with no payment
 *   channel, and Cadenro must keep it unpaid. Mock-only fixtures are reported as SKIP, not as passes.
 *
 *   npm run db:seed && npm run build && npm run start   (or npm run dev)
 *   APP_URL=http://localhost:3000 npx tsx --env-file-if-exists=.env scripts/e2e-smoke.ts
 */
import { randomUUID } from "node:crypto";

const BASE = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Novac's documented success test card (developer.novacpayment.com, API basics → Testing). Test keys only. */
const NOVAC_SUCCESS_TEST_CARD = { cardNumber: "5555555555554444", expiryMonth: "12", expiryYear: "30", cvv: "123", cardPin: "1234" };

/** Pays a Novac TEST checkout the way the hosted page does, via Novac's documented card-payment endpoint. */
async function payWithNovacTestCard(reference: string): Promise<{ ok: boolean; detail: string }> {
  const key = process.env.NOVAC_PUBLIC_KEY ?? "";
  if (!key.startsWith("nc_testpk_")) return { ok: false, detail: "NOVAC_PUBLIC_KEY is not a Novac test key; refusing to send a card" };
  const base = (process.env.NOVAC_API_BASE_URL || "https://api.novacpayment.com").replace(/\/$/, "");
  const res = await fetch(`${base}/api/v1/card-payment`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ ...NOVAC_SUCCESS_TEST_CARD, transactionReference: reference }),
  });
  const body = (await res.json().catch(() => null)) as { status?: boolean; data?: { authMessage?: string } } | null;
  return { ok: res.status === 200 && body?.status === true, detail: `http ${res.status} ${body?.data?.authMessage ?? ""}` };
}
const ACCOUNTS = {
  student: { email: "student2@demo.cadenro.test", password: "demo-student-2026" },
  kitchen: { email: "kitchen@demo.cadenro.test", password: "demo-vendor-2026" },
  pickup: { email: "pickup@demo.cadenro.test", password: "demo-vendor-2026" },
  owner: { email: "owner@demo.cadenro.test", password: "demo-vendor-2026" },
};

class Session {
  cookie = "";
  constructor(public label: string) {}
  async fetch(path: string, init: RequestInit & { json?: unknown; idem?: boolean } = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    if (this.cookie) headers.set("cookie", this.cookie);
    headers.set("origin", BASE);
    let body = init.body;
    if (init.json !== undefined) {
      body = JSON.stringify(init.json);
      headers.set("content-type", "application/json");
    }
    if (init.idem) headers.set("idempotency-key", randomUUID().replace(/-/g, ""));
    const res = await fetch(`${BASE}${path}`, { ...init, body, headers, redirect: "manual" });
    const set = res.headers.getSetCookie?.() ?? [];
    for (const c of set) {
      const [pair] = c.split(";");
      if (pair?.startsWith("cadenro_session=")) this.cookie = pair;
    }
    return res;
  }
  async api<T>(path: string, init: RequestInit & { json?: unknown; idem?: boolean } = {}): Promise<{ status: number; data: T; error?: { code: string; message: string }; meta?: { paymentMode?: string } }> {
    const res = await this.fetch(path, init);
    const text = await res.text();
    let parsed: { data?: T; error?: { code: string; message: string }; meta?: { paymentMode?: string } } = {};
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(`${path}: non-JSON response ${res.status}: ${text.slice(0, 200)}`);
    }
    return { status: res.status, data: parsed.data as T, error: parsed.error, meta: parsed.meta };
  }
}

const results: Array<{ step: string; ok: boolean; detail: string }> = [];
const skipped: string[] = [];
function skip(step: string, why: string) {
  skipped.push(step);
  console.log(`SKIP  ${step}  (${why})`);
}

/** Visible-text leak check: ignores the React flight payload in <script> tags, where $undefined is a legitimate token. */
function leaks(html: string): string | null {
  const visible = html.replace(/<script[\s\S]*?<\/script>/g, "");
  const m = visible.match(/\bundefined\b|\bNaN\b|\[object Object\]|Lorem ipsum/);
  return m ? m[0] : null;
}
function check(step: string, ok: boolean, detail = "") {
  results.push({ step, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${step}${detail ? `  (${detail})` : ""}`);
  if (!ok) throw new Error(`step failed: ${step} ${detail}`);
}

/** Signs in through the JSON auth endpoint (same session cookie as the web form). */
async function signIn(s: Session, acct: { email: string; password: string }) {
  const res = await s.api<{ user: { id: string } | null }>("/api/v1/auth/sign-in", { method: "POST", json: acct });
  if (res.status !== 200 || !s.cookie) throw new Error(`sign-in for ${acct.email} failed: ${res.status} ${res.error?.code ?? ""}`);
}

async function main() {
  // T01: public routes respond.
  for (const path of ["/", "/marketplace", "/how-it-works", "/for-vendors", "/help", "/privacy", "/terms", "/auth/sign-in", "/auth/sign-up"]) {
    const res = await fetch(`${BASE}${path}`);
    check(`GET ${path}`, res.status === 200, `status ${res.status}`);
  }
  const nf = await fetch(`${BASE}/definitely-not-a-page`);
  check("404 page", nf.status === 404, `status ${nf.status}`);
  const protectedRes = await fetch(`${BASE}/app`, { redirect: "manual" });
  check("/app redirects anonymous users to sign-in", protectedRes.status >= 300 && protectedRes.status < 400 && (protectedRes.headers.get("location") ?? "").includes("/auth/sign-in"), `status ${protectedRes.status}`);
  const apiAnon = await fetch(`${BASE}/api/v1/me`);
  check("API refuses anonymous caller", apiAnon.status === 401, `status ${apiAnon.status}`);
  const badLogin = await new Session("anon").api("/api/v1/auth/sign-in", { method: "POST", json: { email: ACCOUNTS.student.email, password: "wrong-password" } });
  check("wrong password rejected", badLogin.status === 401, `status ${badLogin.status}`);

  const student = new Session("student");
  const kitchen = new Session("kitchen");
  const pickup = new Session("pickup");
  const owner = new Session("owner");
  await signIn(student, ACCOUNTS.student);
  check("student signed in", !!student.cookie);
  await signIn(kitchen, ACCOUNTS.kitchen);
  await signIn(pickup, ACCOUNTS.pickup);
  await signIn(owner, ACCOUNTS.owner);
  check("vendor staff signed in", !!kitchen.cookie && !!pickup.cookie && !!owner.cookie);

  const me = await owner.api<{ memberships: Array<{ vendorId: string; vendorSlug: string }> }>("/api/v1/me");
  const vendorId = me.data.memberships[0]!.vendorId;
  const slug = me.data.memberships[0]!.vendorSlug;
  const paymentMode = me.meta?.paymentMode ?? "unknown";
  const sandbox = paymentMode === "novac_sandbox";
  check("server payment mode is mock or Novac sandbox (never live)", paymentMode === "mock" || sandbox, paymentMode);

  // Student: find a bookable slot and an item with stock.
  const vendor = await student.api<{ id: string; items: Array<{ id: string; version: number; name: string }>; days: Array<{ id: string; localDate: string; slots: Array<{ id: string; bookable: boolean; availableUnits: number }>; budgets: Array<{ menuItemId: string; availablePortions: number }> }> }>(`/api/v1/vendors/${slug}`);
  check("public vendor API", vendor.status === 200 && vendor.data.items.length > 0);
  let chosen: { slotId: string; itemId: string; version: number; name: string } | null = null;
  for (const day of vendor.data.days) {
    const slot = day.slots.find((s) => s.bookable && s.availableUnits >= 1);
    const budget = day.budgets.find((b) => b.availablePortions >= 1);
    const item = budget && vendor.data.items.find((i) => i.id === budget.menuItemId);
    if (slot && item) {
      chosen = { slotId: slot.id, itemId: item.id, version: item.version, name: item.name };
      break;
    }
  }
  check("found a bookable window with stock", !!chosen);

  // Paid demand before anything happens, to prove that only a verified payment moves the kitchen's numbers.
  const serviceDay = vendor.data.days.find((d) => d.slots.some((s) => s.id === chosen!.slotId))!;
  const planUrl = `/api/v1/vendor/${vendorId}/planner?serviceDayId=${serviceDay.id}`;
  const paidBefore = (await kitchen.api<{ plan: { summary: { paidPortions: number } } }>(planUrl)).data.plan.summary.paidPortions;

  // Hold (T03) with idempotency key.
  const hold = await student.api<{ orderId: string; totalKobo: string; expiresAt: string }>("/api/v1/orders/hold", { method: "POST", idem: true, json: { vendorId: vendor.data.id, slotId: chosen!.slotId, items: [{ menuItemId: chosen!.itemId, quantity: 1, menuVersion: chosen!.version }] } });
  check("atomic hold created", hold.status === 201, `${hold.status} ${hold.error?.code ?? ""}`);
  const orderId = hold.data.orderId;
  const paidWithHold = (await kitchen.api<{ plan: { summary: { paidPortions: number } } }>(planUrl)).data.plan.summary.paidPortions;
  check("an unpaid hold does not count as paid demand", paidWithHold === paidBefore, `before=${paidBefore} with hold=${paidWithHold}`);

  // Missing idempotency key is rejected (T33 surface).
  const noKey = await student.api("/api/v1/orders/hold", { method: "POST", json: {} });
  check("hold without Idempotency-Key rejected", noKey.status === 422, `${noKey.status}`);

  // Cross-student read denied (T29).
  const other = await kitchen.api(`/api/v1/orders/${orderId}`);
  check("other user cannot read the order", other.status === 404, `${other.status}`);

  // Checkout (T09).
  const checkout = await student.api<{ checkoutUrl: string; merchantReference: string }>(`/api/v1/orders/${orderId}/checkout`, { method: "POST", idem: true });
  check(sandbox ? "checkout created in Novac's test environment" : "checkout created with mock provider", checkout.status === 200 && !!checkout.data.checkoutUrl && (!sandbox || /^https:\/\/([a-z0-9-]+\.)*novacpayment\.com\//.test(checkout.data.checkoutUrl)), `${checkout.status} ${checkout.error?.code ?? ""} ${sandbox ? checkout.data.checkoutUrl?.split("?")[0] ?? "" : ""}`);
  const ref = checkout.data.merchantReference;
  if (sandbox) console.log(`INFO  Novac test reference ${ref}`);
  if (sandbox) {
    // No status check before paying: in Novac's test environment a status check on an unpaid checkout marks it
    // completed with no payment channel, after which the card is refused. The unpaid case is checked separately below.
    const card = await payWithNovacTestCard(ref);
    check("paid with Novac's documented success test card", card.ok, card.detail);
  } else {
  // Browser callback alone must not verify (T12).
  const before = await student.api<{ paymentState: string }>(`/api/v1/orders/${orderId}`);
  const verifyBeforePay = await student.api<{ order: { paymentState: string } }>(`/api/v1/orders/${orderId}/verify`, { method: "POST" });
  check("verify before provider success keeps order unpaid", before.data.paymentState === "PENDING" && verifyBeforePay.data.order.paymentState === "PENDING", verifyBeforePay.data.order.paymentState);

  // Settle on the mock provider through the labelled mock checkout page (server action).
  const mockPage = await student.fetch(`/mock-checkout/${encodeURIComponent(ref)}`);
  const mockHtml = await mockPage.text();
  check("mock checkout page renders for owner only", mockPage.status === 200 && mockHtml.includes("Simulated provider"));
  const actionIds = [...mockHtml.matchAll(/\$ACTION_ID_([0-9a-f]+)/g)].map((x) => x[1]!);
  check("mock checkout exposes settle action", actionIds.length > 0);
  const fd = new FormData();
  fd.set("ref", ref);
  fd.set("outcome", "success");
  fd.set("$ACTION_ID_" + actionIds[0], "");
  // Progressive-enhancement form post (no JS): multipart body carrying the action id; the action redirects to the order.
  const settle = await student.fetch(`/mock-checkout/${encodeURIComponent(ref)}`, { method: "POST", body: fd });
  check("mock settlement submitted", settle.status >= 200 && settle.status < 400, `${settle.status}`);
  }

  // Server verification (T10): poll.
  let paid = false;
  for (let i = 0; i < (sandbox ? 30 : 10) && !paid; i++) {
    const v = await student.api<{ order: { paymentState: string; allocationState: string; fulfillmentState: string } }>(`/api/v1/orders/${orderId}/verify`, { method: "POST" });
    paid = v.data.order.paymentState === "VERIFIED" && v.data.order.allocationState === "ALLOCATED";
    if (!paid) await new Promise((r) => setTimeout(r, sandbox ? 2000 : 500));
  }
  check(sandbox ? "Cadenro verified the payment with Novac and converted the hold to an allocation" : "server verified payment and converted hold to allocation", paid);

  // Second verify is idempotent (T11).
  const again = await student.api<{ order: { paymentState: string; version: number }; checks: unknown[] }>(`/api/v1/orders/${orderId}/verify`, { method: "POST" });
  check("re-verification is idempotent (no re-check of a settled attempt, state unchanged)", again.status === 200 && again.data.order.paymentState === "VERIFIED" && again.data.checks.length === 0, `checks=${again.data.checks.length}`);

  // Vendor sees paid demand (T18) and the plan (T24 surface).
  const today = vendor.data.days.find((d) => d.slots.some((s) => s.id === chosen!.slotId))!;
  const queue = await kitchen.api<{ orders: Array<{ id: string; version: number }> }>(`/api/v1/vendor/${vendorId}/orders?date=${today.localDate}&filter=paid_open`);
  const mine = queue.data.orders.find((o) => o.id === orderId);
  check("kitchen sees the paid order", !!mine);
  const plan = await kitchen.api<{ plan: { batches: unknown[]; summary: { paidPortions: number } } }>(`/api/v1/vendor/${vendorId}/planner?serviceDayId=${today.id}`);
  check("planner returns batches for paid demand", plan.status === 200 && plan.data.plan.summary.paidPortions >= 1, `paid=${plan.data.plan.summary.paidPortions} batches=${plan.data.plan.batches.length}`);
  check("the verified payment raised the planner's paid demand by exactly the order's portions", plan.data.plan.summary.paidPortions === paidBefore + 1, `before=${paidBefore} after=${plan.data.plan.summary.paidPortions}`);

  // Pickup staff cannot run kitchen actions (T19 role check).
  const forbidden = await pickup.api(`/api/v1/vendor/${vendorId}/orders/${orderId}/prepare`, { method: "POST", json: { version: mine!.version } });
  check("pickup role cannot mark preparing", forbidden.status === 403, `${forbidden.status}`);

  // Kitchen: preparing → ready (T19, T20).
  const prep = await kitchen.api<{ version: number }>(`/api/v1/vendor/${vendorId}/orders/${orderId}/prepare`, { method: "POST", json: { version: mine!.version } });
  check("kitchen marked preparing", prep.status === 200, `${prep.status} ${prep.error?.code ?? ""}`);
  const stale = await kitchen.api(`/api/v1/vendor/${vendorId}/orders/${orderId}/ready`, { method: "POST", json: { version: mine!.version } });
  check("stale version is rejected", stale.status === 409, `${stale.status} ${stale.error?.code ?? ""}`);
  const ready = await kitchen.api<{ version: number; fulfillmentState: string }>(`/api/v1/vendor/${vendorId}/orders/${orderId}/ready`, { method: "POST", json: { version: prep.data.version } });
  check("kitchen marked ready", ready.status === 200 && ready.data.fulfillmentState === "READY", `${ready.status}`);

  // Student notification + token (T20/T21).
  const notifs = await student.api<{ items: Array<{ type: string; orderId: string | null }> }>("/api/v1/notifications");
  check("student has a durable ready notification", notifs.data.items.some((n) => n.type === "order.ready" && n.orderId === orderId));
  const token = await student.api<{ qrPayload: string; manualCode: string; qrImage: string }>(`/api/v1/orders/${orderId}/collection-token`);
  check("student receives pickup code with QR image", token.status === 200 && token.data.qrImage.startsWith("data:image/png") && /^[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(token.data.manualCode));

  // Wrong vendor cannot validate (T30 surface): the student's own session is not staff.
  const notStaff = await student.api(`/api/v1/vendor/${vendorId}/pickup/validate`, { method: "POST", json: { code: token.data.qrPayload } });
  check("non-staff cannot validate codes", notStaff.status === 403, `${notStaff.status}`);

  // Pickup: validate then redeem exactly once (T20, T38).
  const preview = await pickup.api<{ publicReference: string }>(`/api/v1/vendor/${vendorId}/pickup/validate`, { method: "POST", json: { code: token.data.qrPayload } });
  check("pickup staff previews the order", preview.status === 200 && !!preview.data.publicReference);
  const idem = randomUUID().replace(/-/g, "");
  const redeem = await pickup.api<{ replayed: boolean }>(`/api/v1/vendor/${vendorId}/pickup/redeem`, { method: "POST", headers: { "idempotency-key": idem }, json: { code: token.data.qrPayload } });
  check("redeemed with manual code path accepted", redeem.status === 201 && redeem.data.replayed === false, `${redeem.status} ${redeem.error?.code ?? ""}`);
  const replay = await pickup.api<{ replayed: boolean }>(`/api/v1/vendor/${vendorId}/pickup/redeem`, { method: "POST", headers: { "idempotency-key": idem }, json: { code: token.data.qrPayload } });
  check("same request replayed, not double-collected", replay.status === 200 && replay.data.replayed === true, `${replay.status}`);
  const dup = await pickup.api(`/api/v1/vendor/${vendorId}/pickup/redeem`, { method: "POST", idem: true, json: { code: token.data.manualCode } });
  check("second scan with a new request is rejected", dup.status === 409 || dup.status === 422, `${dup.status} ${dup.error?.code ?? ""}`);

  // Both sides see the handover; ledger shows the verified payment (T26).
  const final = await student.api<{ fulfillmentState: string; collectedAt: string | null }>(`/api/v1/orders/${orderId}`);
  check("student sees COLLECTED", final.data.fulfillmentState === "COLLECTED" && !!final.data.collectedAt);
  // Ledger entries are stamped when money is verified (today in WAT); the service day may be tomorrow.
  const todayWat = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  const [csvFrom, csvTo] = [todayWat, today.localDate].sort();
  const csv = await owner.fetch(`/api/v1/vendor/${vendorId}/transactions.csv?from=${csvFrom}&to=${csvTo}`);
  const csvText = await csv.text();
  check("owner ledger CSV contains the verified payment", csv.status === 200 && csvText.includes("PAYMENT_RECEIVED") && csvText.includes("PRIMARY"));
  if (sandbox) check("ledger row carries the Novac reference and sandbox mode", csvText.split("\n").some((line) => line.includes(ref) && line.includes("novac_sandbox") && line.includes("novac-")), ref);
  const csvForbidden = await kitchen.fetch(`/api/v1/vendor/${vendorId}/transactions.csv`);
  check("kitchen role cannot export the ledger", csvForbidden.status === 403, `${csvForbidden.status}`);

  // Workspaces render for each role.
  for (const [s, path] of [
    [student, "/app"],
    [student, `/app/orders/${orderId}`],
    [kitchen, "/vendor/kitchen"],
    [owner, "/vendor"],
    [owner, "/vendor/planner"],
    [owner, "/vendor/transactions"],
    [pickup, "/vendor/pickup"],
  ] as Array<[Session, string]>) {
    const r = await s.fetch(path);
    check(`${s.label} GET ${path}`, r.status === 200, `${r.status}`);
  }
  const adminAsStudent = await student.fetch("/admin", { redirect: "manual" });
  check("student cannot open /admin", adminAsStudent.status >= 300 && adminAsStudent.status < 400, `${adminAsStudent.status}`);

  // Failure fixture (T13): pay the wrong amount; the order must stay unpaid and a case must open.
  const hold2 = await student.api<{ orderId: string }>("/api/v1/orders/hold", { method: "POST", idem: true, json: { vendorId: vendor.data.id, slotId: chosen!.slotId, items: [{ menuItemId: chosen!.itemId, quantity: 1, menuVersion: chosen!.version }] } });
  check("second hold for mismatch fixture", hold2.status === 201, `${hold2.status} ${hold2.error?.code ?? ""}`);
  if (sandbox) {
    // The audit's critical finding (CDN-8RKS-3WK9-PAY1): Novac's test environment answers "successful", with no
    // payment channel, for a checkout nobody paid. Cadenro must not count it as paid.
    const unpaid = await student.api<{ merchantReference: string }>(`/api/v1/orders/${hold2.data.orderId}/checkout`, { method: "POST", idem: true });
    check("second checkout created in Novac's test environment", unpaid.status === 200, `${unpaid.status}`);
    console.log(`INFO  unpaid Novac test reference ${unpaid.data.merchantReference}`);
    let unpaidState = "";
    let providerStatus = "";
    for (let i = 0; i < 3; i++) {
      const v = await student.api<{ order: { paymentState: string; allocationState: string }; checks: Array<{ providerStatus: string | null }> }>(`/api/v1/orders/${hold2.data.orderId}/verify`, { method: "POST" });
      unpaidState = `${v.data.order.paymentState}/${v.data.order.allocationState}`;
      providerStatus = v.data.checks.map((c) => c.providerStatus ?? "").join(",");
      await new Promise((r) => setTimeout(r, 2000));
    }
    check("a Novac checkout nobody paid is never marked paid", unpaidState === "PENDING/HELD", `${unpaidState} provider=${providerStatus}`);
    const released = await student.api(`/api/v1/orders/${hold2.data.orderId}/cancel`, { method: "POST", json: { reason: "Smoke test: unpaid checkout" } });
    check("the unpaid checkout's reservation is cancelled and released", released.status === 200, `${released.status} ${released.error?.code ?? ""}`);
    skip("wrong amount never verifies the order", "needs the simulated provider; covered against Novac's documented responses by tests/integration/novac.test.ts");
    skip("amount mismatch opened a case", "as above");
  } else {
  const checkout2 = await student.api<{ merchantReference: string }>(`/api/v1/orders/${hold2.data.orderId}/checkout`, { method: "POST", idem: true });
  const page2 = await student.fetch(`/mock-checkout/${encodeURIComponent(checkout2.data.merchantReference)}`);
  const ids2 = [...(await page2.text()).matchAll(/\$ACTION_ID_([0-9a-f]+)/g)].map((x) => x[1]!);
  const fd2 = new FormData();
  fd2.set("ref", checkout2.data.merchantReference);
  fd2.set("outcome", "wrong_amount");
  fd2.set("$ACTION_ID_" + ids2[0], "");
  const settle2 = await student.fetch(`/mock-checkout/${encodeURIComponent(checkout2.data.merchantReference)}`, { method: "POST", body: fd2 });
  check("wrong-amount settlement submitted", settle2.status >= 200 && settle2.status < 400, `${settle2.status}`);
  const after2 = await student.api<{ order: { paymentState: string; allocationState: string; openCases: Array<{ type: string }> } }>(`/api/v1/orders/${hold2.data.orderId}/verify`, { method: "POST" });
  check("wrong amount never verifies the order", after2.data.order.paymentState === "PENDING" && after2.data.order.allocationState === "HELD", `${after2.data.order.paymentState}/${after2.data.order.allocationState}`);
  check("amount mismatch opened a case", after2.data.order.openCases.some((c) => c.type === "AMOUNT_MISMATCH"), after2.data.order.openCases.map((c) => c.type).join(","));
  }

  // Admin console renders and shows the case; support/admin reads are role-gated.
  const admin = new Session("admin");
  await signIn(admin, { email: "admin@demo.cadenro.test", password: "demo-admin-2026" });
  for (const path of ["/admin", "/admin/cases", "/admin/refunds", "/admin/vendors", "/admin/audit", "/admin/system"]) {
    const r = await admin.fetch(path);
    const html = await r.text();
    check(`admin GET ${path}`, r.status === 200 && leaks(html) === null, `${r.status} ${leaks(html) ?? ""}`);
    if (path === "/admin/cases" && !sandbox) check("case queue lists the amount mismatch", html.toLowerCase().includes("amount mismatch"));
  }
  const vendorAdminAsStudent = await student.fetch("/vendor", { redirect: "manual" });
  check("student without membership gets the not-a-vendor page, not data", vendorAdminAsStudent.status === 200 && (await vendorAdminAsStudent.text()).includes("not on a vendor team"));

  // Remaining workspace pages render without server errors or leaked placeholders.
  const sweep: Array<[Session, string]> = [
    [student, "/app/marketplace"],
    [student, `/app/vendors/${slug}`],
    [student, "/app/cart"],
    [student, `/app/checkout/${hold2.data.orderId}`],
    [student, "/app/orders"],
    [student, "/app/orders?scope=past"],
    [student, "/app/notifications"],
    [student, "/app/settings"],
    [owner, "/vendor/orders"],
    [owner, `/vendor/orders/${orderId}`],
    [owner, "/vendor/menu"],
    [owner, "/vendor/service-days"],
    [owner, "/vendor/settings"],
    [kitchen, "/vendor/planner"],
    [pickup, "/vendor/orders"],
    [new Session("anon"), `/vendors/${slug}`],
    [new Session("anon"), "/marketplace?q=rice"],
  ];
  for (const [s, path] of sweep) {
    const r = await s.fetch(path, { redirect: "manual" });
    const html = r.status === 200 ? await r.text() : "";
    check(`${s.label} GET ${path}`, r.status === 200 && leaks(html) === null, `${r.status} ${leaks(html) ?? ""}`);
  }
  const kitchenMenu = await kitchen.fetch("/vendor/menu", { redirect: "manual" });
  check("kitchen role is redirected away from manager pages", kitchenMenu.status >= 300 && kitchenMenu.status < 400, `${kitchenMenu.status}`);

  const passed = results.filter((r) => r.ok).length;
  console.log(`\n${passed}/${results.length} checks passed against ${BASE} (payment mode ${paymentMode}${skipped.length ? `; ${skipped.length} mock-only checks skipped` : ""})`);
}

main().catch((err) => {
  console.error("\nSMOKE FAILED:", err instanceof Error ? err.message : err);
  const passed = results.filter((r) => r.ok).length;
  console.log(`${passed}/${results.length} checks passed before failure`);
  process.exit(1);
});
