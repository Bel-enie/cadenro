/**
 * Starts a disposable, real PostgreSQL server for integration tests (no SQLite, no mocks),
 * applies all migrations, and removes the cluster afterwards.
 */
import EmbeddedPostgres from "embedded-postgres";
import { readdir, rm } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { migrate } from "../../src/lib/migrate";
import { TEST_DB_PORT, TEST_DB_URL } from "./env";

async function removeStaleClusters(root: string): Promise<void> {
  const entries = await readdir(root).catch(() => [] as string[]);
  for (const e of entries) {
    if (e.startsWith("pg-test-")) await rm(path.join(root, e), { recursive: true, force: true }).catch(() => undefined);
  }
}

export default async function setup() {
  const root = path.resolve(".data");
  await removeStaleClusters(root);
  const dir = path.join(root, `pg-test-${randomBytes(4).toString("hex")}`);
  const pg = new EmbeddedPostgres({
    databaseDir: dir,
    port: TEST_DB_PORT,
    user: "cadenro",
    password: "cadenro-test",
    persistent: false,
    // UTF-8 like the hosted database (Neon). On Windows, initdb otherwise picks the code-page locale (WIN1252),
    // which cannot store characters such as the naira sign.
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: () => undefined,
    onError: (e) => console.error("[postgres:test]", e),
  });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("cadenro_test");
  await migrate(TEST_DB_URL, () => undefined);
  return async () => {
    // Windows sometimes still holds file handles for a moment after shutdown; the next run sweeps leftovers.
    await pg.stop().catch(() => undefined);
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  };
}
