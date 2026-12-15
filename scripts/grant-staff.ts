/**
 * Gives an existing account a platform role (ADMIN or SUPPORT), for the Cadenro team's own accounts: to read
 * every feedback response and work the case queue. Sample accounts are refused because their passwords are
 * printed on the sign-in page. The account must already exist, so sign in once first (for example with Google).
 *
 * Usage: npm run staff:grant -- <email> [ADMIN|SUPPORT]
 */
import { closePool, one, withTx } from "../src/lib/db";
import { audit } from "../src/modules/orders/common";

async function main(): Promise<void> {
  const [email, roleArg = "ADMIN"] = process.argv.slice(2);
  const role = roleArg.toUpperCase();
  if (!email) throw new Error("Usage: npm run staff:grant -- <email> [ADMIN|SUPPORT]");
  if (role !== "ADMIN" && role !== "SUPPORT") throw new Error("The role must be ADMIN or SUPPORT.");
  if (/@demo\.cadenro\.test$/i.test(email)) throw new Error("Refused: sample accounts have public passwords and cannot be given staff roles.");
  const user = await one<{ id: string }>("select id from users where lower(email) = lower($1)", [email]);
  if (!user) throw new Error("No account has that email. Sign in once (for example with Google), then run this again.");
  const added = await withTx(async (tx) => {
    const row = await one("insert into platform_roles (user_id, role) values ($1, $2) on conflict do nothing returning user_id", [user.id, role], tx);
    if (row) await audit(tx, { actor: { type: "SYSTEM", id: null }, action: "platform_role.grant", objectType: "user", objectId: user.id, metadata: { role, via: "staff:grant" } });
    return Boolean(row);
  });
  console.log(added ? `Granted ${role} to that account.` : `That account already has ${role}.`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => closePool());
