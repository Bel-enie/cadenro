/**
 * Runs a real local PostgreSQL server (embedded-postgres binaries) for development.
 * Data persists in .data/pg. Leave this running in its own terminal; Ctrl+C stops it cleanly.
 * This is for local development only; deployed environments use a managed PostgreSQL DATABASE_URL.
 */
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import path from "node:path";

const port = Number(process.env.LOCAL_PG_PORT ?? 54329);
const dir = path.resolve(".data", "pg");

async function main() {
  const pg = new EmbeddedPostgres({
    databaseDir: dir,
    port,
    user: "cadenro",
    password: "cadenro-local-dev",
    persistent: true,
    // UTF-8 like the hosted database (Neon). On Windows, initdb otherwise picks the code-page locale (WIN1252),
    // which cannot store characters such as the naira sign.
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: () => undefined,
    onError: (e) => console.error("[postgres]", e),
  });
  const fresh = !existsSync(path.join(dir, "PG_VERSION"));
  if (fresh) await pg.initialise();
  await pg.start();
  if (fresh) await pg.createDatabase("cadenro");
  console.log(`PostgreSQL running on port ${port} (data: ${dir}).`);
  console.log(`DATABASE_URL=postgres://cadenro:cadenro-local-dev@localhost:${port}/cadenro`);
  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  setInterval(() => undefined, 1 << 30);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
