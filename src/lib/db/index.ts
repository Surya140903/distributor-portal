import { AsyncLocalStorage } from "async_hooks";
import {
  createClient,
  type Client,
  type InArgs,
  type Transaction,
} from "@libsql/client";
import fs from "fs";
import path from "path";
import { SCHEMA_SQL } from "@/lib/db/schema";
import { DB_SCHEMA_VERSION, migrateDatabase } from "@/lib/db/migrate";

type Executor = Client | Transaction;

/** Bump when SCHEMA_SQL / migrations change so existing processes re-apply. */
const SCHEMA_VERSION = DB_SCHEMA_VERSION;

const globalForDb = globalThis as unknown as {
  __riyazLibsql?: Client;
  __riyazSchemaReady?: number;
};

const txStore = new AsyncLocalStorage<Transaction>();

function resolveLocalDbPath() {
  const custom = process.env.DATABASE_PATH;
  if (custom) {
    return path.isAbsolute(custom)
      ? custom
      : path.join(/*turbopackIgnore: true*/ process.cwd(), custom);
  }
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "riyaz.db");
}

function createDbClient(): Client {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (url) {
    return createClient({ url, authToken });
  }

  const dbPath = resolveLocalDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  return createClient({ url: `file:${dbPath}` });
}

async function ensureSchema(client: Client) {
  if (globalForDb.__riyazSchemaReady === SCHEMA_VERSION) return;

  const statements = SCHEMA_SQL.split(";")
    .map((chunk) =>
      chunk
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith("--"))
        .join("\n")
        .trim()
    )
    .filter((s) => s.length > 0);

  for (const statement of statements) {
    await client.execute(statement);
  }

  await migrateDatabase(client);

  globalForDb.__riyazSchemaReady = SCHEMA_VERSION;
}

export async function getDb(): Promise<Client> {
  if (!globalForDb.__riyazLibsql) {
    globalForDb.__riyazLibsql = createDbClient();
  }
  await ensureSchema(globalForDb.__riyazLibsql);
  return globalForDb.__riyazLibsql;
}

async function executor(): Promise<Executor> {
  const tx = txStore.getStore();
  if (tx) return tx;
  return getDb();
}

function asRecord(row: Record<string, unknown> | undefined) {
  if (!row) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    out[key] = typeof value === "bigint" ? Number(value) : value;
  }
  return out;
}

export async function queryOne(
  sql: string,
  args: InArgs = []
): Promise<Record<string, unknown> | undefined> {
  const db = await executor();
  const rs = await db.execute({ sql, args });
  return asRecord(rs.rows[0] as Record<string, unknown> | undefined);
}

export async function queryAll(
  sql: string,
  args: InArgs = []
): Promise<Record<string, unknown>[]> {
  const db = await executor();
  const rs = await db.execute({ sql, args });
  return rs.rows.map((row) => asRecord(row as Record<string, unknown>)!);
}

export async function execute(sql: string, args: InArgs = []) {
  const db = await executor();
  return db.execute({ sql, args });
}

export async function withTransaction<T>(fn: () => Promise<T>): Promise<T> {
  const existing = txStore.getStore();
  if (existing) return fn();

  const client = await getDb();
  const tx = await client.transaction("write");
  try {
    const result = await txStore.run(tx, fn);
    await tx.commit();
    return result;
  } catch (error) {
    try {
      await tx.rollback();
    } catch {
      // ignore rollback errors
    }
    throw error;
  }
}

export function boolToInt(value: boolean) {
  return value ? 1 : 0;
}

export function intToBool(value: number | boolean) {
  return Boolean(value);
}
