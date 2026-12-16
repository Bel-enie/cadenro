import { createHash, createHmac } from "node:crypto";
import { rateLimit, requirePlatformRole } from "@/lib/auth";
import { config } from "@/lib/config";
import { one, q, withTx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { toCsv } from "@/modules/analytics";
import { audit } from "@/modules/orders/common";
import {
  COMMENT_MAX,
  CONTACT_MAX,
  DEVICES,
  FEEDBACK_ROLES,
  FEEDBACK_STATUS,
  FOOD_FREQUENCY,
  LEFTOVERS,
  NAME_MAX,
  PLANNING_MAX,
  SOLD_OUT,
  TRIED,
  USUAL_WAIT,
  YES_MAYBE_NO,
  type Device,
  type FeedbackRole,
  type FeedbackStatus,
  type FoodFrequency,
  type Leftovers,
  type SoldOut,
  type Tried,
  type UsualWait,
  type YesMaybeNo,
} from "./options";

/**
 * Feedback from people trying Cadenro, through the public form at /feedback (no account needed).
 *
 * Contact details and the source hash are for platform staff only. Totals count only responses marked COUNTED,
 * so the team's own answers (TEAM) and junk (EXCLUDED) never inflate them. Nothing here invents or seeds a response:
 * every row is one submission of the form.
 */

export interface FeedbackInput {
  role: FeedbackRole;
  tried: Tried;
  overall: number;
  ease: number | null;
  trust: number | null;
  wouldUse: YesMaybeNo;
  foodFrequency: FoodFrequency | null;
  usualWait: UsualWait | null;
  soldOut: SoldOut | null;
  kitchenPlanning: string | null;
  kitchenLeftovers: Leftovers | null;
  preordersHelp: YesMaybeNo | null;
  liked: string | null;
  improve: string | null;
  firstName: string | null;
  contact: string | null;
  quoteConsent: boolean;
}

const invalid = (message: string): never => {
  throw new DomainError("VALIDATION_ERROR", message);
};

const isBlank = (v: unknown) => v === undefined || v === null || v === "";

function choice<T extends Record<string, string>>(options: T, v: unknown, message: string, required: true): keyof T & string;
function choice<T extends Record<string, string>>(options: T, v: unknown, message: string, required: false): (keyof T & string) | null;
function choice<T extends Record<string, string>>(options: T, v: unknown, message: string, required: boolean): (keyof T & string) | null {
  if (isBlank(v)) return required ? invalid(message) : null;
  if (typeof v !== "string" || !Object.prototype.hasOwnProperty.call(options, v)) return invalid(message);
  return v as keyof T & string;
}

function rating(v: unknown, label: string, required: boolean): number | null {
  if (isBlank(v) || v === 0) return required ? invalid(`Choose a rating for "${label}".`) : null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 5) return invalid(`Ratings are 1 to 5 stars ("${label}").`);
  return n;
}

function text(v: unknown, max: number, label: string): string | null {
  if (isBlank(v)) return null;
  if (typeof v !== "string") return invalid(`"${label}" must be text.`);
  const s = v.trim().replace(/\s+\n/g, "\n");
  if (!s) return null;
  if (s.length > max) return invalid(`Keep "${label}" under ${max} characters.`);
  return s;
}

/**
 * Checks and tidies one form submission. Questions that do not apply to the chosen role are dropped, so a
 * kitchen's answer never carries a student's queue answers and the other way round.
 */
export function normaliseFeedback(input: unknown): FeedbackInput {
  const b = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  // A hidden field people never see. Anything typed into it came from a script.
  if (!isBlank(b.website)) invalid("This response could not be accepted.");
  const role = choice(FEEDBACK_ROLES, b.role, "Tell us who you are.", true);
  const student = role === "STUDENT";
  const kitchen = role === "KITCHEN";
  const firstName = text(b.firstName, NAME_MAX, "First name");
  const contact = text(b.contact, CONTACT_MAX, "Email or phone");
  if (contact && contact.length < 3) invalid('"Email or phone" looks too short.');
  return {
    role,
    tried: choice(TRIED, b.tried, "Tell us whether you tried Cadenro.", true),
    overall: rating(b.overall, "Overall", true)!,
    ease: rating(b.ease, "Ease of use", false),
    trust: rating(b.trust, "Trust", false),
    wouldUse: choice(YES_MAYBE_NO, b.wouldUse, "Tell us whether you would use Cadenro.", true),
    foodFrequency: student ? choice(FOOD_FREQUENCY, b.foodFrequency, "Choose how often you buy food on campus.", false) : null,
    usualWait: student ? choice(USUAL_WAIT, b.usualWait, "Choose how long you usually wait.", false) : null,
    soldOut: student ? choice(SOLD_OUT, b.soldOut, "Choose how often your meal was sold out.", false) : null,
    kitchenPlanning: kitchen ? text(b.kitchenPlanning, PLANNING_MAX, "How you decide how much to cook") : null,
    kitchenLeftovers: kitchen ? choice(LEFTOVERS, b.kitchenLeftovers, "Choose how often food is left unsold.", false) : null,
    preordersHelp: kitchen ? choice(YES_MAYBE_NO, b.preordersHelp, "Tell us whether paid advance orders would help.", false) : null,
    liked: text(b.liked, COMMENT_MAX, "What you liked"),
    improve: text(b.improve, COMMENT_MAX, "What to improve"),
    firstName,
    contact,
    quoteConsent: b.quoteConsent === true,
  };
}

/** The kind of device, from the User-Agent header. Only this coarse class is stored, never the header itself. */
export function deviceFrom(userAgent: string | null | undefined): Device {
  if (!userAgent) return "UNKNOWN";
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(userAgent)) return "TABLET";
  if (/Mobi|iPhone|iPod|Android|Opera Mini|IEMobile/i.test(userAgent)) return "PHONE";
  return "COMPUTER";
}

/** A keyed one-way hash of the network address: enough to rate-limit and spot duplicates, useless to anyone else. */
function sourceHashOf(ip: string): string {
  return createHmac("sha256", config().PICKUP_SIGNING_SECRET).update(`feedback-source:${ip}`).digest("hex");
}

export async function submitFeedback(
  input: unknown,
  source: { ip: string; userAgent: string | null; userId: string | null },
): Promise<{ id: string }> {
  const f = normaliseFeedback(input);
  const sourceHash = sourceHashOf(source.ip);
  await rateLimit(`feedback:${sourceHash}`, 5, 3600);
  const contentHash = createHash("sha256").update(JSON.stringify({ sourceHash, ...f })).digest("hex");
  const row = await one<{ id: string }>(
    `insert into feedback_responses (role, tried, overall, ease, trust, would_use, food_frequency, usual_wait, sold_out,
       kitchen_planning, kitchen_leftovers, preorders_help, liked, improve, first_name, contact, quote_consent, device,
       user_id, source_hash, content_hash)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
     on conflict (content_hash) do nothing
     returning id`,
    [
      f.role, f.tried, f.overall, f.ease, f.trust, f.wouldUse, f.foodFrequency, f.usualWait, f.soldOut,
      f.kitchenPlanning, f.kitchenLeftovers, f.preordersHelp, f.liked, f.improve, f.firstName, f.contact, f.quoteConsent,
      deviceFrom(source.userAgent), source.userId, sourceHash, contentHash,
    ],
  );
  if (!row) throw new DomainError("INVALID_TRANSITION", "We already have this response. Thank you!");
  return row;
}

// ---------------------------------------------------------------------------
// Staff views (SUPPORT or ADMIN)
// ---------------------------------------------------------------------------

/**
 * How much of the feedback a staff account may see. The sample accounts' passwords are printed on the sign-in
 * page so that anyone can try every role, so a sample staff account gets the public-safe view: totals, and only
 * the responses whose authors agreed to be quoted, without contact details. It cannot change or export anything.
 * The team's own staff accounts get everything.
 */
export type FeedbackAccess = "FULL" | "SAMPLE";

const SAMPLE_EMAIL = /@demo\.cadenro\.test$/i;

export async function feedbackAccess(staffUserId: string): Promise<FeedbackAccess> {
  await requirePlatformRole(staffUserId);
  const user = await one<{ email: string }>("select email from users where id = $1", [staffUserId]);
  return !user || SAMPLE_EMAIL.test(user.email) ? "SAMPLE" : "FULL";
}

async function requireFullAccess(staffUserId: string): Promise<void> {
  if ((await feedbackAccess(staffUserId)) !== "FULL") {
    throw new DomainError("FORBIDDEN", "Sample accounts can look at feedback but not change or export it. Use one of the Cadenro team's own staff accounts.");
  }
}

export interface FeedbackRow {
  id: string;
  createdAt: string;
  role: FeedbackRole;
  tried: Tried;
  overall: number;
  ease: number | null;
  trust: number | null;
  wouldUse: YesMaybeNo;
  foodFrequency: FoodFrequency | null;
  usualWait: UsualWait | null;
  soldOut: SoldOut | null;
  kitchenPlanning: string | null;
  kitchenLeftovers: Leftovers | null;
  preordersHelp: YesMaybeNo | null;
  liked: string | null;
  improve: string | null;
  firstName: string | null;
  contact: string | null;
  quoteConsent: boolean;
  device: Device;
  signedIn: boolean;
  /** Signed in with one of the public sample accounts, whose passwords are on the sign-in page: anyone could be behind it. */
  sampleAccount: boolean;
  /** Signed in with the respondent's own account (not a sample one), and that account has an order whose payment Cadenro verified. */
  verifiedOrder: boolean;
  status: FeedbackStatus;
  /** Shown on the public site (/project); only possible for a Counted answer with a comment and quoting consent. */
  published: boolean;
}

type DbRow = {
  id: string;
  created_at: Date;
  role: FeedbackRole;
  tried: Tried;
  overall: number;
  ease: number | null;
  trust: number | null;
  would_use: YesMaybeNo;
  food_frequency: FoodFrequency | null;
  usual_wait: UsualWait | null;
  sold_out: SoldOut | null;
  kitchen_planning: string | null;
  kitchen_leftovers: Leftovers | null;
  preorders_help: YesMaybeNo | null;
  liked: string | null;
  improve: string | null;
  first_name: string | null;
  contact: string | null;
  quote_consent: boolean;
  device: Device;
  signed_in: boolean;
  sample_account: boolean;
  verified_order: boolean;
  status: FeedbackStatus;
  published: boolean;
};

/** Sample accounts are shared and come with seeded paid orders, so their orders say nothing about who answered. */
const SAMPLE_ACCOUNT_SQL = "exists (select 1 from users u where u.id = f.user_id and lower(u.email) like '%@demo.cadenro.test')";
const VERIFIED_ORDER_SQL = `(not ${SAMPLE_ACCOUNT_SQL} and exists (select 1 from orders o where o.student_id = f.user_id and o.payment_state = 'VERIFIED'))`;

const SELECT = `select f.id, f.created_at, f.role, f.tried, f.overall, f.ease, f.trust, f.would_use, f.food_frequency,
                      f.usual_wait, f.sold_out, f.kitchen_planning, f.kitchen_leftovers, f.preorders_help, f.liked,
                      f.improve, f.first_name, f.contact, f.quote_consent, f.device, f.status,
                      f.published_at is not null as published,
                      f.user_id is not null as signed_in,
                      ${SAMPLE_ACCOUNT_SQL} as sample_account,
                      ${VERIFIED_ORDER_SQL} as verified_order
                 from feedback_responses f`;

const toRow = (r: DbRow): FeedbackRow => ({
  id: r.id,
  createdAt: r.created_at.toISOString(),
  role: r.role,
  tried: r.tried,
  overall: r.overall,
  ease: r.ease,
  trust: r.trust,
  wouldUse: r.would_use,
  foodFrequency: r.food_frequency,
  usualWait: r.usual_wait,
  soldOut: r.sold_out,
  kitchenPlanning: r.kitchen_planning,
  kitchenLeftovers: r.kitchen_leftovers,
  preordersHelp: r.preorders_help,
  liked: r.liked,
  improve: r.improve,
  firstName: r.first_name,
  contact: r.contact,
  quoteConsent: r.quote_consent,
  device: r.device,
  signedIn: r.signed_in,
  sampleAccount: r.sample_account,
  verifiedOrder: r.verified_order,
  status: r.status,
  published: r.published,
});

/**
 * Responses, newest first. The team's own staff accounts get every response with contact details; a sample staff
 * account gets only the responses whose authors agreed to be quoted, with contact details removed.
 */
export async function listFeedback(staffUserId: string, limit = 500): Promise<{ access: FeedbackAccess; rows: FeedbackRow[] }> {
  const access = await feedbackAccess(staffUserId);
  const rows = await q<DbRow>(`${SELECT} ${access === "FULL" ? "" : "where f.quote_consent"} order by f.created_at desc limit $1`, [limit]);
  return { access, rows: rows.map(toRow).map((r) => (access === "FULL" ? r : { ...r, contact: null })) };
}

export interface Average {
  average: number | null;
  count: number;
}

export interface FeedbackSummary {
  totals: Record<FeedbackStatus, number>;
  /** The rest of the summary counts COUNTED responses only. */
  byRole: Record<FeedbackRole, number>;
  ratings: { overall: Average; ease: Average; trust: Average };
  wouldUse: Record<YesMaybeNo, number>;
  tried: Record<Tried, number>;
  foodFrequency: Record<FoodFrequency, number>;
  usualWait: Record<UsualWait, number>;
  soldOut: Record<SoldOut, number>;
  kitchenLeftovers: Record<Leftovers, number>;
  preordersHelp: Record<YesMaybeNo, number>;
  devices: Record<Device, number>;
  signedIn: number;
  sampleAccount: number;
  verifiedOrder: number;
  quotable: number;
}

const zeros = <T extends Record<string, string>>(o: T) => Object.fromEntries(Object.keys(o).map((k) => [k, 0])) as Record<keyof T, number>;

const COUNTED_COLUMNS = {
  role: FEEDBACK_ROLES,
  would_use: YES_MAYBE_NO,
  tried: TRIED,
  food_frequency: FOOD_FREQUENCY,
  usual_wait: USUAL_WAIT,
  sold_out: SOLD_OUT,
  kitchen_leftovers: LEFTOVERS,
  preorders_help: YES_MAYBE_NO,
  device: DEVICES,
} as const;

async function distribution<C extends keyof typeof COUNTED_COLUMNS>(column: C): Promise<Record<keyof (typeof COUNTED_COLUMNS)[C], number>> {
  const out = zeros(COUNTED_COLUMNS[column]) as Record<string, number>;
  // `column` is one of the fixed keys above, never user input.
  const rows = await q<{ v: string | null; n: string }>(
    `select ${column} as v, count(*)::text as n from feedback_responses where status = 'COUNTED' and ${column} is not null group by ${column}`,
  );
  for (const r of rows) if (r.v !== null && r.v in out) out[r.v] = Number(r.n);
  return out as Record<keyof (typeof COUNTED_COLUMNS)[C], number>;
}

const avg = (a: string | null, n: string): Average => ({ average: a === null ? null : Math.round(Number(a) * 10) / 10, count: Number(n) });

export async function feedbackSummary(staffUserId: string): Promise<FeedbackSummary> {
  await requirePlatformRole(staffUserId);
  const [statusRows, stats, byRole, wouldUse, tried, foodFrequency, usualWait, soldOut, kitchenLeftovers, preordersHelp, devices] = await Promise.all([
    q<{ status: FeedbackStatus; n: string }>("select status, count(*)::text as n from feedback_responses group by status"),
    one<{
      overall: string | null; overall_n: string; ease: string | null; ease_n: string; trust: string | null; trust_n: string;
      signed_in: string; sample_account: string; verified_order: string; quotable: string;
    }>(
      `select avg(overall)::text as overall, count(overall)::text as overall_n,
              avg(ease)::text as ease, count(ease)::text as ease_n,
              avg(trust)::text as trust, count(trust)::text as trust_n,
              count(*) filter (where user_id is not null)::text as signed_in,
              count(*) filter (where ${SAMPLE_ACCOUNT_SQL})::text as sample_account,
              count(*) filter (where ${VERIFIED_ORDER_SQL})::text as verified_order,
              count(*) filter (where quote_consent and (liked is not null or improve is not null))::text as quotable
         from feedback_responses f where status = 'COUNTED'`,
    ),
    distribution("role"),
    distribution("would_use"),
    distribution("tried"),
    distribution("food_frequency"),
    distribution("usual_wait"),
    distribution("sold_out"),
    distribution("kitchen_leftovers"),
    distribution("preorders_help"),
    distribution("device"),
  ]);
  const totals = zeros(FEEDBACK_STATUS);
  for (const r of statusRows) totals[r.status] = Number(r.n);
  return {
    totals,
    byRole,
    ratings: { overall: avg(stats!.overall, stats!.overall_n), ease: avg(stats!.ease, stats!.ease_n), trust: avg(stats!.trust, stats!.trust_n) },
    wouldUse,
    tried,
    foodFrequency,
    usualWait,
    soldOut,
    kitchenLeftovers,
    preordersHelp,
    devices,
    signedIn: Number(stats!.signed_in),
    sampleAccount: Number(stats!.sample_account),
    verifiedOrder: Number(stats!.verified_order),
    quotable: Number(stats!.quotable),
  };
}

/** Marks a response as counted, the team's own, or excluded. Audited; the response itself is never edited or deleted. */
export async function setFeedbackStatus(staffUserId: string, id: string, status: string): Promise<void> {
  await requireFullAccess(staffUserId);
  if (!Object.prototype.hasOwnProperty.call(FEEDBACK_STATUS, status)) invalid("Unknown status.");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new DomainError("NOT_FOUND", "Response not found.");
  await withTx(async (tx) => {
    const before = await one<{ status: FeedbackStatus }>("select status from feedback_responses where id = $1 for update", [id], tx);
    if (!before) throw new DomainError("NOT_FOUND", "Response not found.");
    if (before.status === status) return;
    // An answer that stops counting also leaves the public site (the database would refuse it otherwise).
    await q(
      `update feedback_responses set status = $2, status_changed_by = $3, status_changed_at = now(),
              published_at = case when $2 = 'COUNTED' then published_at end,
              published_by = case when $2 = 'COUNTED' then published_by end
        where id = $1`,
      [id, status, staffUserId],
      tx,
    );
    await audit(tx, { actor: { type: "SUPPORT", id: staffUserId }, action: "feedback.status", objectType: "feedback_response", objectId: id, metadata: { from: before.status, to: status } });
  });
}

/** Shows an answer on /project, or takes it off. Team staff only; audited; refuses anything the author did not agree to. */
export async function setFeedbackPublished(staffUserId: string, id: string, publish: boolean): Promise<void> {
  await requireFullAccess(staffUserId);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new DomainError("NOT_FOUND", "Response not found.");
  await withTx(async (tx) => {
    const r = await one<{ status: FeedbackStatus; quote_consent: boolean; has_comment: boolean; published: boolean }>(
      `select status, quote_consent, (liked is not null or improve is not null) as has_comment, published_at is not null as published
         from feedback_responses where id = $1 for update`,
      [id],
      tx,
    );
    if (!r) throw new DomainError("NOT_FOUND", "Response not found.");
    if (r.published === publish) return;
    if (publish && !(r.status === "COUNTED" && r.quote_consent && r.has_comment)) {
      invalid("Only a Counted answer with a comment, whose author ticked the quoting box, can be shown on the site.");
    }
    await q(
      "update feedback_responses set published_at = case when $2 then now() end, published_by = case when $2 then $3::uuid end where id = $1",
      [id, publish, staffUserId],
      tx,
    );
    await audit(tx, { actor: { type: "SUPPORT", id: staffUserId }, action: publish ? "feedback.publish" : "feedback.unpublish", objectType: "feedback_response", objectId: id });
  });
}

/**
 * Corrects the name shown with an answer, for example a nickname, once the team has checked with its author. Only the
 * name changes, never the answer; the change is audited with the old and new name.
 */
export async function setFeedbackName(staffUserId: string, id: string, name: string): Promise<void> {
  await requireFullAccess(staffUserId);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new DomainError("NOT_FOUND", "Response not found.");
  const next = name.trim().replace(/\s+/g, " ");
  if (!next || next.length > NAME_MAX) invalid(`Enter a name of 1 to ${NAME_MAX} characters.`);
  await withTx(async (tx) => {
    const r = await one<{ first_name: string | null }>("select first_name from feedback_responses where id = $1 for update", [id], tx);
    if (!r) throw new DomainError("NOT_FOUND", "Response not found.");
    if (r.first_name === next) return;
    await q("update feedback_responses set first_name = $2 where id = $1", [id, next], tx);
    await audit(tx, { actor: { type: "SUPPORT", id: staffUserId }, action: "feedback.rename", objectType: "feedback_response", objectId: id, metadata: { from: r.first_name, to: next } });
  });
}

export interface PublicQuote {
  id: string;
  /** The first word of the name the author gave (they agreed to their first name being quoted), or null. */
  firstName: string | null;
  role: FeedbackRole;
  createdAt: string;
  /** Their overall rating, 1 to 5 stars. */
  overall: number | null;
  liked: string | null;
  improve: string | null;
}

export interface PublicFeedback {
  quotes: PublicQuote[];
  /** Totals over every Counted answer (the team's own and excluded answers are left out). Counts, not percentages. */
  counted: number;
  wouldUse: Record<YesMaybeNo, number>;
  overall: Average;
}

/** What /project and the homepage show: the answers the team chose to publish, and totals across every Counted answer. No contact details, ever. */
export async function publicFeedback(limit = 12): Promise<PublicFeedback> {
  const [quotes, totals] = await Promise.all([
    q<{ id: string; first_name: string | null; role: FeedbackRole; created_at: Date; overall: number | null; liked: string | null; improve: string | null }>(
      `select id, first_name, role, created_at, overall, liked, improve from feedback_responses
        where published_at is not null and status = 'COUNTED' and quote_consent
        order by created_at desc limit $1`,
      [limit],
    ),
    one<{ counted: string; yes: string; maybe: string; no: string; overall: string | null; overall_n: string }>(
      `select count(*)::text as counted,
              count(*) filter (where would_use = 'YES')::text as yes,
              count(*) filter (where would_use = 'MAYBE')::text as maybe,
              count(*) filter (where would_use = 'NO')::text as no,
              avg(overall)::text as overall, count(overall)::text as overall_n
         from feedback_responses where status = 'COUNTED'`,
    ),
  ]);
  return {
    quotes: quotes.map((r) => ({
      id: r.id,
      firstName: r.first_name?.trim().split(/\s+/)[0] || null,
      role: r.role,
      createdAt: r.created_at.toISOString(),
      overall: r.overall === null ? null : Number(r.overall),
      liked: r.liked,
      improve: r.improve,
    })),
    counted: Number(totals!.counted),
    wouldUse: { YES: Number(totals!.yes), MAYBE: Number(totals!.maybe), NO: Number(totals!.no) },
    overall: avg(totals!.overall, totals!.overall_n),
  };
}

const CSV_COLUMNS = [
  "created_at_utc", "status", "role", "tried", "overall", "ease", "trust", "would_use", "food_frequency", "usual_wait", "sold_out",
  "kitchen_planning", "kitchen_leftovers", "preorders_help", "liked", "improve", "first_name", "contact", "quote_consent", "device",
  "signed_in", "sample_account", "verified_order",
];

/** CSV of every response, for the team's own staff accounts. Formula-injection safe (toCsv). The source hash is never exported. */
export async function feedbackCsv(staffUserId: string): Promise<string> {
  await requireFullAccess(staffUserId);
  const { rows } = await listFeedback(staffUserId, 10_000);
  if (!rows.length) return `${CSV_COLUMNS.join(",")}\r\n`;
  return toCsv(
    rows.map((r) => ({
      created_at_utc: r.createdAt,
      status: r.status,
      role: r.role,
      tried: r.tried,
      overall: r.overall,
      ease: r.ease,
      trust: r.trust,
      would_use: r.wouldUse,
      food_frequency: r.foodFrequency,
      usual_wait: r.usualWait,
      sold_out: r.soldOut,
      kitchen_planning: r.kitchenPlanning,
      kitchen_leftovers: r.kitchenLeftovers,
      preorders_help: r.preordersHelp,
      liked: r.liked,
      improve: r.improve,
      first_name: r.firstName,
      contact: r.contact,
      quote_consent: r.quoteConsent ? "yes" : "no",
      device: r.device,
      signed_in: r.signedIn ? "yes" : "no",
      sample_account: r.sampleAccount ? "yes" : "no",
      verified_order: r.verifiedOrder ? "yes" : "no",
    })),
  );
}
