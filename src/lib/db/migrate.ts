import type { Client } from "@libsql/client";

/** Target schema version persisted in `_schema_meta`. */
export const DB_SCHEMA_VERSION = 3;

async function tableExists(client: Client, table: string) {
  const rs = await client.execute({
    sql: `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`,
    args: [table],
  });
  return rs.rows.length > 0;
}

async function columnExists(client: Client, table: string, column: string) {
  const rs = await client.execute(`PRAGMA table_info(${table})`);
  return rs.rows.some((row) => String(row.name) === column);
}

async function getMeta(client: Client, key: string) {
  if (!(await tableExists(client, "_schema_meta"))) return null;
  const rs = await client.execute({
    sql: `SELECT value FROM _schema_meta WHERE key = ?`,
    args: [key],
  });
  return rs.rows[0] ? String(rs.rows[0].value) : null;
}

async function setMeta(client: Client, key: string, value: string) {
  await client.execute({
    sql: `INSERT INTO _schema_meta (key, value) VALUES (?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    args: [key, value],
  });
}

async function rebuildUsersForRoles(client: Client) {
  const rs = await client.execute(
    `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'`
  );
  const createSql = String(rs.rows[0]?.sql || "");
  if (
    createSql.includes("'ABOVE_HEAD'") &&
    createSql.includes("head_id")
  ) {
    return;
  }

  await client.execute("PRAGMA foreign_keys = OFF");
  try {
    await client.execute(`
      CREATE TABLE users_v3 (
        id TEXT PRIMARY KEY,
        login_name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        phone_number TEXT,
        full_name TEXT NOT NULL,
        company_name TEXT,
        address TEXT,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        role TEXT NOT NULL CHECK (role IN ('ABOVE_HEAD', 'HEAD', 'DISTRIBUTOR')),
        head_id TEXT REFERENCES users_v3(id) ON DELETE SET NULL
      )
    `);

    const hasHeadId = await columnExists(client, "users", "head_id");
    await client.execute(`
      INSERT INTO users_v3 (
        id, login_name, password_hash, phone_number, full_name,
        company_name, address, is_active, created_at, updated_at, role, head_id
      )
      SELECT
        id, login_name, password_hash, phone_number, full_name,
        company_name, address, is_active, created_at, updated_at, role,
        ${hasHeadId ? "head_id" : "NULL"}
      FROM users
    `);

    await client.execute(`DROP TABLE users`);
    await client.execute(`ALTER TABLE users_v3 RENAME TO users`);
    await client.execute(`DROP INDEX IF EXISTS users_one_head`);
    await client.execute(`
      CREATE UNIQUE INDEX IF NOT EXISTS users_one_above_head
        ON users (role) WHERE role = 'ABOVE_HEAD'
    `);
    await client.execute(
      `CREATE INDEX IF NOT EXISTS idx_users_head ON users(head_id)`
    );
  } finally {
    await client.execute("PRAGMA foreign_keys = ON");
  }
}

async function ensureOrderPaymentColumns(client: Client) {
  if (!(await columnExists(client, "orders", "amount_paid"))) {
    await client.execute(
      `ALTER TABLE orders ADD COLUMN amount_paid REAL NOT NULL DEFAULT 0`
    );
  }
  if (!(await columnExists(client, "orders", "payment_status"))) {
    await client.execute(
      `ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'pending'`
    );
  }
  await client.execute(`
    UPDATE orders
    SET payment_status = CASE
      WHEN COALESCE(amount_paid, 0) <= 0 THEN 'pending'
      WHEN COALESCE(amount_paid, 0) + 0.0000001 >= total_amount THEN 'paid'
      ELSE 'partial'
    END
    WHERE payment_status IS NULL
       OR payment_status NOT IN ('pending','partial','paid')
  `);
}

async function backfillDealerHeads(client: Client) {
  const head = await client.execute(
    `SELECT id FROM users WHERE role = 'HEAD' ORDER BY created_at ASC LIMIT 1`
  );
  const headId = head.rows[0] ? String(head.rows[0].id) : null;
  if (!headId) return;

  await client.execute({
    sql: `UPDATE users
          SET head_id = ?
          WHERE role = 'DISTRIBUTOR' AND (head_id IS NULL OR head_id = '')`,
    args: [headId],
  });
}

/**
 * Additive migrations for databases created before SCHEMA_VERSION bumps.
 * Safe to re-run (idempotent).
 */
export async function migrateDatabase(client: Client) {
  const current = Number((await getMeta(client, "version")) || 0);

  if (current < 3) {
    if (await tableExists(client, "users")) {
      await rebuildUsersForRoles(client);
    }
    if (await tableExists(client, "orders")) {
      await ensureOrderPaymentColumns(client);
    }
    await backfillDealerHeads(client);
  }

  await setMeta(client, "version", String(DB_SCHEMA_VERSION));
}
