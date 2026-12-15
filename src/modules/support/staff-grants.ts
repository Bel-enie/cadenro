/**
 * Gives ADMIN to the Cadenro team's own accounts at deploy time, for hosts where the production database is not
 * reachable from a terminal. The emails come from the GRANT_ADMIN_EMAILS setting (comma-separated). An email only
 * counts if an active account signed in with Google using it: Google checked that the person owns the address,
 * so typing an email into the setting cannot hand admin to an account someone else registered with a password.
 * Sample addresses are refused because their passwords are printed on the sign-in page. Granting is idempotent
 * and audited; nothing is ever revoked here.
 */
import { one, withTx } from "@/lib/db";
import { audit } from "@/modules/orders/common";

const SAMPLE_EMAIL = /@demo\.cadenro\.test$/i;

export type GrantSummary = { granted: number; already: number; notFound: number; refused: number };

export function parseGrantEmails(raw: string | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    const email = part.trim().toLowerCase();
    if (email) seen.add(email);
  }
  return [...seen];
}

export async function grantAdminsFromSetting(raw: string | undefined): Promise<GrantSummary> {
  const summary: GrantSummary = { granted: 0, already: 0, notFound: 0, refused: 0 };
  for (const email of parseGrantEmails(raw)) {
    if (SAMPLE_EMAIL.test(email) || !email.includes("@")) {
      summary.refused += 1;
      continue;
    }
    const user = await one<{ id: string }>(
      `select u.id from users u
         join user_identities i on i.user_id = u.id and i.provider = 'google'
        where lower(i.email) = $1 and u.status = 'ACTIVE'`,
      [email],
    );
    if (!user) {
      summary.notFound += 1;
      continue;
    }
    const added = await withTx(async (tx) => {
      const row = await one("insert into platform_roles (user_id, role) values ($1, 'ADMIN') on conflict do nothing returning user_id", [user.id], tx);
      if (row) await audit(tx, { actor: { type: "SYSTEM", id: null }, action: "platform_role.grant", objectType: "user", objectId: user.id, metadata: { role: "ADMIN", via: "deploy" } });
      return Boolean(row);
    });
    if (added) summary.granted += 1;
    else summary.already += 1;
  }
  return summary;
}
