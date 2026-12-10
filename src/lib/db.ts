import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { config } from "./config";

/**
 * Server-only PostgreSQL access. Every critical mutation runs inside `withTx`, which retries
 * serialization failures and deadlocks with jitter. Callers must never perform provider network
 * calls inside the transaction callback (TRD §2, §7).
 */

type Db = { pool: Pool };
const g = globalThis as unknown as { __cadenroDb?: Db };

export function pool(): Pool {
  if (!g.__cadenroDb) {
    g.__cadenroDb = { pool: new Pool({ connectionString: config().DATABASE_URL, max: 10, idleTimeoutMillis: 30_000 }) };
  }
  return g.__cadenroDb.pool;
}

export type Tx = PoolClient;

const RETRYABLE = new Set(["40001", "40P01"]); // serialization_failure, deadlock_detected

export async function withTx<T>(fn: (tx: Tx) => Promise<T>, retries = 4): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const client = await pool().connect();
    try {
      await client.query("begin");
      const result = await fn(client);
      await client.query("commit");
      return result;
    } catch (err) {
      await client.query("rollback").catch(() => undefined);
      const code = (err as { code?: string }).code;
      if (code && RETRYABLE.has(code) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 15 * 2 ** attempt + Math.random() * 25));
        continue;
      }
      throw err;
    } finally {
      client.release();
    }
  }
}

export async function q<R extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = [],
  client?: Tx,
): Promise<R[]> {
  const res = await (client ?? pool()).query<R>(sql, params);
  return res.rows;
}

export async function one<R extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = [], client?: Tx): Promise<R | undefined> {
  const rows = await q<R>(sql, params, client);
  return rows[0];
}

export async function closePool(): Promise<void> {
  if (g.__cadenroDb) {
    await g.__cadenroDb.pool.end();
    g.__cadenroDb = undefined;
  }
}

export const isUniqueViolation = (e: unknown) => (e as { code?: string }).code === "23505";
export const isCheckViolation = (e: unknown) => (e as { code?: string }).code === "23514";
