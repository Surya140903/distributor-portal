import { boolToInt, execute, queryOne, withTransaction } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { hashPassword } from "@/lib/password";

const SEED_USERS = [
  {
    login_name: "abovehead",
    password: "Above@123",
    phone_number: "+919800000001",
    full_name: "Riyaz Above Head",
    role: "ABOVE_HEAD" as const,
  },
  {
    login_name: "head",
    password: "Head@123",
    phone_number: "+919876543210",
    full_name: "Riyaz Distributor",
    role: "HEAD" as const,
  },
  {
    login_name: "dist1",
    password: "Dist@123",
    phone_number: "+919811111111",
    full_name: "Dealer One",
    company_name: "One Traders",
    role: "DISTRIBUTOR" as const,
  },
  {
    login_name: "dist2",
    password: "Dist@123",
    phone_number: "+919822222222",
    full_name: "Dealer Two",
    company_name: "Two Supplies",
    role: "DISTRIBUTOR" as const,
  },
  {
    login_name: "dist3",
    password: "Dist@123",
    phone_number: "+919833333333",
    full_name: "Dealer Three",
    company_name: "Three Mart",
    role: "DISTRIBUTOR" as const,
  },
];

async function ensureAboveHeadExists() {
  const existing = await queryOne(
    `SELECT id FROM users WHERE role = 'ABOVE_HEAD' LIMIT 1`
  );
  if (existing) return;

  const byLogin = await queryOne(
    `SELECT id FROM users WHERE login_name = ? COLLATE NOCASE`,
    ["abovehead"]
  );
  if (byLogin) {
    await execute(`UPDATE users SET role = 'ABOVE_HEAD' WHERE id = ?`, [
      String(byLogin.id),
    ]);
    return;
  }

  const stamp = nowIso();
  await execute(
    `INSERT INTO users (
      id, login_name, password_hash, phone_number, full_name,
      company_name, address, is_active, created_at, updated_at, role, head_id
    ) VALUES (?, ?, ?, ?, ?, NULL, NULL, 1, ?, ?, 'ABOVE_HEAD', NULL)`,
    [
      newId(),
      "abovehead",
      await hashPassword("Above@123"),
      "+919800000001",
      "Riyaz Above Head",
      stamp,
      stamp,
    ]
  );
}

async function ensureDealerHeadsLinked() {
  const head = await queryOne(
    `SELECT id FROM users WHERE role = 'HEAD' ORDER BY created_at ASC LIMIT 1`
  );
  if (!head) return;
  await execute(
    `UPDATE users
     SET head_id = ?
     WHERE role = 'DISTRIBUTOR' AND (head_id IS NULL OR head_id = '')`,
    [String(head.id)]
  );
}

export async function seedDatabase() {
  if (
    process.env.NEXT_PHASE === "phase-production-build" ||
    process.env.CI === "true"
  ) {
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
      const existing = await queryOne(`SELECT COUNT(*) AS c FROM users`);
      if (Number(existing?.c ?? 0) > 0) return { seeded: false as const };

      let headId: string | null = null;
      const idByLogin = new Map<string, string>();

      for (const u of hashedUsers) {
        const id = newId();
        idByLogin.set(u.login_name, id);
        if (u.role === "HEAD") headId = id;

        await execute(
          `INSERT INTO users (
            id, login_name, password_hash, phone_number, full_name,
            company_name, address, is_active, created_at, updated_at, role, head_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
            u.role,
            u.role === "DISTRIBUTOR" ? headId : null,
          ]
        );
      }

      // Link dealers after head id is known (in case insert order varies)
      if (headId) {
        await execute(
          `UPDATE users SET head_id = ? WHERE role = 'DISTRIBUTOR'`,
          [headId]
        );
      }

      const catId = newId();
      await execute(
        `INSERT INTO categories (id, name, description, created_at)
         VALUES (?, ?, ?, ?)`,
        [catId, "General", "Default category", stamp]
      );

      const products = [
        {
          name: "Premium Rice 25kg",
          sku: "RICE-25",
          price: 1450,
          stock: 40,
          description: "Long grain premium rice bag.",
        },
        {
          name: "Cooking Oil 5L",
          sku: "OIL-5L",
          price: 780,
          stock: 25,
          description: "Refined sunflower cooking oil.",
        },
        {
          name: "Wheat Flour 10kg",
          sku: "FLOUR-10",
          price: 420,
          stock: 8,
          description: "Low stock sample for alert testing.",
        },
      ];

      for (const p of products) {
        const id = newId();
        await execute(
          `INSERT INTO products (
            id, name, description, sku, category_id, price, stock_qty,
            low_stock_threshold, image_path, is_active, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, ?, ?)`,
          [
            id,
            p.name,
            p.description,
            p.sku,
            catId,
            p.price,
            p.stock,
            10,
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

    // Existing DBs: ensure Above Head + dealer hierarchy without reseeding catalog
    await ensureAboveHeadExists();
    await ensureDealerHeadsLinked();

    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("UNIQUE")) {
      await ensureAboveHeadExists();
      await ensureDealerHeadsLinked();
      return { seeded: false };
    }
    throw error;
  }
}

export async function ensureSeeded() {
  return seedDatabase();
}
