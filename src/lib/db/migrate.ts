import type { Client } from "@libsql/client";

/** Target schema version persisted in `_schema_meta`. */
export const DB_SCHEMA_VERSION = 4;

async function tableExists(client: Client, table: string) {
  const rs = await client.execute({
    sql: `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`,
    args: [table],
  });
  return rs.rows.length > 0;
}

function rowColumnName(row: Record<string, unknown>): string {
  if (row.name != null) return String(row.name);
  if (row.Name != null) return String(row.Name);
  // PRAGMA table_info column order: cid, name, type, notnull, dflt_value, pk
  if (row[1] != null) return String(row[1]);
  return "";
}

async function columnExists(client: Client, table: string, column: string) {
  const rs = await client.execute(`PRAGMA table_info(${table})`);
  return rs.rows.some(
    (row) => rowColumnName(row as Record<string, unknown>) === column
  );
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

async function addColumnIfMissing(
  client: Client,
  table: string,
  column: string,
  definition: string
) {
  if (await columnExists(client, table, column)) return;
  try {
    await client.execute(
      `ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`
    );
  } catch (error) {
    // Concurrent cold starts may race on ADD COLUMN
    const message = error instanceof Error ? error.message : String(error);
    if (!/duplicate column/i.test(message)) throw error;
  }
}

async function rebuildUsersForRoles(client: Client) {
  const rs = await client.execute(
    `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'`
  );
  const createSql = String(rs.rows[0]?.sql || "");
  if (createSql.includes("'ABOVE_HEAD'") && createSql.includes("head_id")) {
    return;
  }

  // Prefer additive column first — works on Turso HTTP without table rebuild.
  await addColumnIfMissing(client, "users", "head_id", "TEXT");

  // Expand role CHECK in one batch so Turso keeps foreign_keys=OFF for DROP.
  try {
    const statements = [
      "PRAGMA foreign_keys = OFF",
      `CREATE TABLE users_v3 (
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
        head_id TEXT
      )`,
      `INSERT INTO users_v3 (
        id, login_name, password_hash, phone_number, full_name,
        company_name, address, is_active, created_at, updated_at, role, head_id
      )
      SELECT
        id, login_name, password_hash, phone_number, full_name,
        company_name, address, is_active, created_at, updated_at, role, head_id
      FROM users`,
      "DROP TABLE users",
      "ALTER TABLE users_v3 RENAME TO users",
      "DROP INDEX IF EXISTS users_one_head",
      `CREATE UNIQUE INDEX IF NOT EXISTS users_one_above_head
        ON users (role) WHERE role = 'ABOVE_HEAD'`,
      "CREATE INDEX IF NOT EXISTS idx_users_head ON users(head_id)",
      "PRAGMA foreign_keys = ON",
    ];

    if (typeof client.batch === "function") {
      await client.batch(
        statements.map((sql) => ({ sql })),
        "write"
      );
    } else {
      for (const sql of statements) {
        await client.execute(sql);
      }
    }
  } catch (error) {
    console.error(
      "[migrate] users rebuild skipped:",
      error instanceof Error ? error.message : error
    );
  }
}

async function ensureOrderPaymentColumns(client: Client) {
  await addColumnIfMissing(
    client,
    "orders",
    "amount_paid",
    "REAL NOT NULL DEFAULT 0"
  );
  await addColumnIfMissing(
    client,
    "orders",
    "payment_status",
    "TEXT NOT NULL DEFAULT 'pending'"
  );

  // Verify columns exist — critical for production Turso
  if (!(await columnExists(client, "orders", "payment_status"))) {
    throw new Error("Migration failed: orders.payment_status still missing");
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

async function ensurePaymentsTable(client: Client) {
  await client.execute(`
    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      distributor_id TEXT NOT NULL REFERENCES users(id),
      amount REAL NOT NULL CHECK (amount > 0),
      note TEXT,
      confirmed_by TEXT NOT NULL REFERENCES users(id),
      confirmed_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  await client.execute(`
    CREATE INDEX IF NOT EXISTS idx_payments_order
      ON payments(order_id, confirmed_at)
  `);
  await client.execute(`
    CREATE INDEX IF NOT EXISTS idx_payments_distributor
      ON payments(distributor_id, confirmed_at)
  `);
  await client.execute(`
    CREATE INDEX IF NOT EXISTS idx_orders_payment_status
      ON orders(payment_status)
  `);
}

async function backfillDealerHeads(client: Client) {
  if (!(await columnExists(client, "users", "head_id"))) return;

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
 * Safe to re-run (idempotent). Payment columns always verified.
 */
export async function migrateDatabase(client: Client) {
  // Always ensure payment columns first — do not gate on version so a failed
  // earlier users rebuild cannot leave Turso missing payment_status.
  if (await tableExists(client, "orders")) {
    await ensureOrderPaymentColumns(client);
  }
  await ensurePaymentsTable(client);

  const current = Number((await getMeta(client, "version")) || 0);

  if (current < 4) {
    if (await tableExists(client, "users")) {
      await rebuildUsersForRoles(client);
    }
    await backfillDealerHeads(client);
  }

  await setMeta(client, "version", String(DB_SCHEMA_VERSION));
}
