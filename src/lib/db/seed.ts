import { boolToInt, execute, queryOne, withTransaction } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { hashPassword } from "@/lib/password";

const ABOVE_LOGIN = "riyazadmin";
const HEAD_LOGIN = "riyaz";
const ADMIN_PASSWORD = "P@ssw0rd";

const SEED_USERS = [
  {
    login_name: ABOVE_LOGIN,
    password: ADMIN_PASSWORD,
    phone_number: "+919800000001",
    full_name: "Admin",
    role: "ABOVE_HEAD" as const,
    is_above_head: true,
  },
  {
    login_name: HEAD_LOGIN,
    password: ADMIN_PASSWORD,
    phone_number: "+919876543210",
    full_name: "Distributor",
    role: "HEAD" as const,
    is_above_head: false,
  },
  {
    login_name: "dist1",
    password: "Dist@123",
    phone_number: "+919811111111",
    full_name: "Dealer One",
    company_name: "One Traders",
    role: "DISTRIBUTOR" as const,
    is_above_head: false,
  },
  {
    login_name: "dist2",
    password: "Dist@123",
    phone_number: "+919822222222",
    full_name: "Dealer Two",
    company_name: "Two Supplies",
    role: "DISTRIBUTOR" as const,
    is_above_head: false,
  },
  {
    login_name: "dist3",
    password: "Dist@123",
    phone_number: "+919833333333",
    full_name: "Dealer Three",
    company_name: "Three Mart",
    role: "DISTRIBUTOR" as const,
    is_above_head: false,
  },
];

const globalForSeed = globalThis as unknown as {
  __riyazSeedReady?: boolean;
  __riyazSeedInFlight?: Promise<{ seeded: boolean }>;
};

async function ensureAboveHeadExists() {
  const existingFlag = await queryOne(
    `SELECT id FROM users
     WHERE is_above_head = 1 OR role = 'ABOVE_HEAD'
        OR lower(login_name) IN ('riyazadmin', 'abovehead')
     LIMIT 1`
  );
  if (existingFlag) {
    await execute(
      `UPDATE users SET is_above_head = 1
       WHERE id = ? OR lower(login_name) IN ('riyazadmin', 'abovehead') OR role = 'ABOVE_HEAD'`,
      [String(existingFlag.id)]
    );
    return;
  }

  const stamp = nowIso();
  const passwordHash = await hashPassword(ADMIN_PASSWORD);
  const id = newId();

  // Prefer ABOVE_HEAD role when the CHECK allows it; otherwise store as HEAD
  // with is_above_head=1 (Turso legacy CHECK: HEAD | DISTRIBUTOR only).
  try {
    await execute(
      `INSERT INTO users (
        id, login_name, password_hash, phone_number, full_name,
        company_name, address, is_active, created_at, updated_at, role, head_id, is_above_head
      ) VALUES (?, ?, ?, ?, ?, NULL, NULL, 1, ?, ?, 'ABOVE_HEAD', NULL, 1)`,
      [id, ABOVE_LOGIN, passwordHash, "+919800000001", "Admin", stamp, stamp]
    );
  } catch {
    await execute(
      `INSERT INTO users (
        id, login_name, password_hash, phone_number, full_name,
        company_name, address, is_active, created_at, updated_at, role, head_id, is_above_head
      ) VALUES (?, ?, ?, ?, ?, NULL, NULL, 1, ?, ?, 'HEAD', NULL, 1)`,
      [id, ABOVE_LOGIN, passwordHash, "+919800000001", "Admin", stamp, stamp]
    );
  }
}

/** Rename legacy admin logins and rotate passwords once on existing DBs. */
async function syncCanonicalAdminCredentials() {
  const stamp = nowIso();
  const meta = await queryOne(
    `SELECT value FROM _schema_meta WHERE key = 'admin_creds_v3'`
  );
  const alreadySynced = String(meta?.value ?? "") === "1";
  const passwordHash = alreadySynced
    ? null
    : await hashPassword(ADMIN_PASSWORD);

  const above = await queryOne(
    `SELECT id, login_name FROM users
     WHERE is_above_head = 1 OR role = 'ABOVE_HEAD'
        OR lower(login_name) IN ('riyazadmin', 'abovehead')
     ORDER BY CASE lower(login_name)
       WHEN 'riyazadmin' THEN 0
       WHEN 'abovehead' THEN 1
       ELSE 2 END
     LIMIT 1`
  );
  if (above) {
    const needsRename =
      String(above.login_name).toLowerCase() !== ABOVE_LOGIN;
    if (needsRename || passwordHash || !alreadySynced) {
      await execute(
        `UPDATE users
         SET login_name = ?,
             password_hash = COALESCE(?, password_hash),
             is_above_head = 1,
             full_name = 'Admin',
             updated_at = ?
         WHERE id = ?`,
        [ABOVE_LOGIN, passwordHash, stamp, String(above.id)]
      );
    }
  }

  const head = await queryOne(
    `SELECT id, login_name FROM users
     WHERE role = 'HEAD' AND COALESCE(is_above_head, 0) = 0
       AND lower(login_name) IN ('riyaz', 'head')
     ORDER BY CASE lower(login_name)
       WHEN 'riyaz' THEN 0
       WHEN 'head' THEN 1
       ELSE 2 END
     LIMIT 1`
  );
  if (head) {
    const needsRename = String(head.login_name).toLowerCase() !== HEAD_LOGIN;
    if (needsRename || passwordHash || !alreadySynced) {
      await execute(
        `UPDATE users
         SET login_name = ?,
             password_hash = COALESCE(?, password_hash),
             full_name = 'Distributor',
             updated_at = ?
         WHERE id = ?`,
        [HEAD_LOGIN, passwordHash, stamp, String(head.id)]
      );
    }
  }

  if (!alreadySynced) {
    await execute(
      `INSERT INTO _schema_meta (key, value) VALUES ('admin_creds_v3', '1')
       ON CONFLICT(key) DO UPDATE SET value = '1'`
    );
  }
}

async function safeEnsureAboveHead() {
  try {
    await ensureAboveHeadExists();
  } catch (error) {
    console.error(
      "[seed] Above Head ensure skipped:",
      error instanceof Error ? error.message : error
    );
  }
}

async function ensureDealerHeadsLinked() {
  const head = await queryOne(
    `SELECT id FROM users
     WHERE role = 'HEAD' AND COALESCE(is_above_head, 0) = 0
     ORDER BY created_at ASC LIMIT 1`
  );
  if (!head) return;
  await execute(
    `UPDATE users
     SET head_id = ?
     WHERE role = 'DISTRIBUTOR' AND (head_id IS NULL OR head_id = '')`,
    [String(head.id)]
  );
}

async function runPostSeedMaintenance() {
  await safeEnsureAboveHead();
  try {
    await syncCanonicalAdminCredentials();
  } catch (error) {
    console.error(
      "[seed] admin credential sync skipped:",
      error instanceof Error ? error.message : error
    );
  }
  try {
    await ensureDealerHeadsLinked();
  } catch (error) {
    console.error(
      "[seed] dealer head link skipped:",
      error instanceof Error ? error.message : error
    );
  }
}

async function seedDatabaseInner() {
  if (
    process.env.NEXT_PHASE === "phase-production-build" ||
    process.env.CI === "true"
  ) {
    return { seeded: false };
  }

  // Cheap path for every authenticated request after first warm check.
  if (globalForSeed.__riyazSeedReady) {
    return { seeded: false };
  }

  // Check BEFORE any bcrypt — hashing 5 passwords was the main TTFB killer.
  const existing = await queryOne(`SELECT COUNT(*) AS c FROM users`);
  if (Number(existing?.c ?? 0) > 0) {
    await runPostSeedMaintenance();
    globalForSeed.__riyazSeedReady = true;
    return { seeded: false };
  }

  const hashedUsers: Array<
    (typeof SEED_USERS)[number] & { password_hash: string }
  > = [];
  for (const u of SEED_USERS) {
    hashedUsers.push({
      ...u,
      password_hash: await hashPassword(u.password),
    });
  }

  const stamp = nowIso();

  try {
    const result = await withTransaction(async () => {
      const again = await queryOne(`SELECT COUNT(*) AS c FROM users`);
      if (Number(again?.c ?? 0) > 0) return { seeded: false as const };

      let headId: string | null = null;

      for (const u of hashedUsers) {
        const id = newId();
        if (u.role === "HEAD" && !u.is_above_head) headId = id;

        let roleToInsert: string = u.role;
        // Fresh DBs may still hit legacy CHECK in rare cases — fall back below.
        try {
          await execute(
            `INSERT INTO users (
              id, login_name, password_hash, phone_number, full_name,
              company_name, address, is_active, created_at, updated_at, role, head_id, is_above_head
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id,
              u.login_name,
              u.password_hash,
              u.phone_number,
              u.full_name,
              "company_name" in u ? u.company_name ?? null : null,
              null,
              boolToInt(true),
              stamp,
              stamp,
              roleToInsert,
              u.role === "DISTRIBUTOR" ? headId : null,
              boolToInt(u.is_above_head),
            ]
          );
        } catch {
          roleToInsert = u.role === "ABOVE_HEAD" ? "HEAD" : u.role;
          await execute(
            `INSERT INTO users (
              id, login_name, password_hash, phone_number, full_name,
              company_name, address, is_active, created_at, updated_at, role, head_id, is_above_head
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id,
              u.login_name,
              u.password_hash,
              u.phone_number,
              u.full_name,
              "company_name" in u ? u.company_name ?? null : null,
              null,
              boolToInt(true),
              stamp,
              stamp,
              roleToInsert,
              u.role === "DISTRIBUTOR" ? headId : null,
              boolToInt(u.is_above_head),
            ]
          );
        }
      }

      if (headId) {
        await execute(
          `UPDATE users SET head_id = ? WHERE role = 'DISTRIBUTOR'`,
          [headId]
        );
      }

      const categories = [
        {
          name: "CPVC Gold",
          description: "CPVC hot & cold water pipes and fittings",
          image: "/brand/section-cpvc-hero.jpg",
        },
        {
          name: "uPVC Gold",
          description: "uPVC plumbing pipes and fittings",
          image: "/brand/section-upvc.jpg",
        },
        {
          name: "SWR",
          description: "Soil, waste & rainwater drainage systems",
          image: "/brand/section-swr.jpg",
        },
      ] as const;

      const categoryIds: Record<string, string> = {};
      for (const cat of categories) {
        const id = newId();
        categoryIds[cat.name] = id;
        await execute(
          `INSERT INTO categories (id, name, description, created_at)
           VALUES (?, ?, ?, ?)`,
          [id, cat.name, cat.description, stamp]
        );
      }

      const products = [
        {
          name: 'PIPE SDR 11 — 1/2"',
          sku: "CPVC-PIPE-SDR-11-1-2",
          category: "CPVC Gold",
          price: 0,
          stock: 40,
          description: "CPVC Gold pipe SDR 11 (Class 1), 1/2 inch.",
          image: "/brand/section-cpvc-hero.jpg",
        },
        {
          name: 'ELBOW 90° — 1"',
          sku: "CPVC-ELBOW-90-1",
          category: "CPVC Gold",
          price: 0,
          stock: 25,
          description: "CPVC Gold elbow 90°, 1 inch.",
          image: "/brand/section-cpvc-hero.jpg",
        },
        {
          name: 'COUPLER (SCH 80) — 2"',
          sku: "UPVC-COUPLER-SCH80-2",
          category: "uPVC Gold",
          price: 0,
          stock: 8,
          description: "uPVC Gold coupler SCH 80, 2 inch — low stock sample.",
          image: "/brand/section-upvc.jpg",
        },
      ];

      for (const p of products) {
        const id = newId();
        await execute(
          `INSERT INTO products (
            id, name, description, sku, category_id, price, stock_qty,
            low_stock_threshold, image_path, is_active, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          [
            id,
            p.name,
            p.description,
            p.sku,
            categoryIds[p.category],
            p.price,
            p.stock,
            10,
            p.image,
            stamp,
            stamp,
          ]
        );
        await execute(
          `INSERT INTO inventory_transactions (
            id, product_id, delta, reason, order_id, actor_id, note, stock_after, created_at
          ) VALUES (?, ?, ?, 'initial', NULL, NULL, 'Seed stock', ?, ?)`,
          [newId(), id, p.stock, p.stock, stamp]
        );
      }

      return { seeded: true as const };
    });

    await runPostSeedMaintenance();
    globalForSeed.__riyazSeedReady = true;
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("UNIQUE")) {
      await runPostSeedMaintenance();
      globalForSeed.__riyazSeedReady = true;
      return { seeded: false };
    }
    throw error;
  }
}

export async function seedDatabase() {
  if (globalForSeed.__riyazSeedReady) {
    return { seeded: false };
  }
  if (!globalForSeed.__riyazSeedInFlight) {
    globalForSeed.__riyazSeedInFlight = seedDatabaseInner().finally(() => {
      globalForSeed.__riyazSeedInFlight = undefined;
    });
  }
  return globalForSeed.__riyazSeedInFlight;
}

export async function ensureSeeded() {
  return seedDatabase();
}
