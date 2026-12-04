import { getDb, boolToInt } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { hashPassword } from "@/lib/password";

const SEED_USERS = [
  {
    login_name: "head",
    password: "Head@123",
    phone_number: "+919876543210",
    full_name: "Head Admin",
    role: "HEAD" as const,
  },
  {
    login_name: "dist1",
    password: "Dist@123",
    phone_number: "+919811111111",
    full_name: "Distributor One",
    company_name: "One Traders",
    role: "DISTRIBUTOR" as const,
  },
  {
    login_name: "dist2",
    password: "Dist@123",
    phone_number: "+919822222222",
    full_name: "Distributor Two",
    company_name: "Two Supplies",
    role: "DISTRIBUTOR" as const,
  },
  {
    login_name: "dist3",
    password: "Dist@123",
    phone_number: "+919833333333",
    full_name: "Distributor Three",
    company_name: "Three Mart",
    role: "DISTRIBUTOR" as const,
  },
];

export async function seedDatabase() {
  // Skip during Next.js production build / prerender
  if (
    process.env.NEXT_PHASE === "phase-production-build" ||
    process.env.CI === "true"
  ) {
    return { seeded: false };
  }

  const db = getDb();

  // Prepare password hashes outside the lock
  const hashedUsers: Array<(typeof SEED_USERS)[number] & { password_hash: string }> =
    [];
  for (const u of SEED_USERS) {
    hashedUsers.push({
      ...u,
      password_hash: await hashPassword(u.password),
    });
  }

  const stamp = nowIso();

  const runSeed = db.transaction(() => {
    const existing = db.prepare("SELECT COUNT(*) AS c FROM users").get() as {
      c: number;
    };
    if (existing.c > 0) return { seeded: false as const };

    const insertUser = db.prepare(`
      INSERT INTO users (
        id, login_name, password_hash, phone_number, full_name,
        company_name, address, is_active, created_at, updated_at, role
      ) VALUES (
        @id, @login_name, @password_hash, @phone_number, @full_name,
        @company_name, @address, @is_active, @created_at, @updated_at, @role
      )
    `);

    for (const u of hashedUsers) {
      insertUser.run({
        id: newId(),
        login_name: u.login_name,
        password_hash: u.password_hash,
        phone_number: u.phone_number,
        full_name: u.full_name,
        company_name: "company_name" in u ? u.company_name ?? null : null,
        address: null,
        is_active: boolToInt(true),
        created_at: stamp,
        updated_at: stamp,
        role: u.role,
      });
    }

    const catId = newId();
    db.prepare(
      `INSERT INTO categories (id, name, description, created_at)
       VALUES (?, ?, ?, ?)`
    ).run(catId, "General", "Default category", stamp);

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

    const insertProduct = db.prepare(`
      INSERT INTO products (
        id, name, description, sku, category_id, price, stock_qty,
        low_stock_threshold, image_path, is_active, created_at, updated_at
      ) VALUES (
        @id, @name, @description, @sku, @category_id, @price, @stock_qty,
        @low_stock_threshold, NULL, 1, @created_at, @updated_at
      )
    `);

    const insertTx = db.prepare(`
      INSERT INTO inventory_transactions (
        id, product_id, delta, reason, order_id, actor_id, note, stock_after, created_at
      ) VALUES (?, ?, ?, 'initial', NULL, NULL, 'Seed stock', ?, ?)
    `);

    for (const p of products) {
      const id = newId();
      insertProduct.run({
        id,
        name: p.name,
        description: p.description,
        sku: p.sku,
        category_id: catId,
        price: p.price,
        stock_qty: p.stock,
        low_stock_threshold: 10,
        created_at: stamp,
        updated_at: stamp,
      });
      insertTx.run(newId(), id, p.stock, p.stock, stamp);
    }

    return { seeded: true as const };
  });

  try {
    return runSeed();
  } catch (error) {
    // Concurrent seed during cold start — treat unique race as already seeded
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("UNIQUE")) return { seeded: false };
    throw error;
  }
}

/** Call from server entrypoints so first request seeds the DB. */
export async function ensureSeeded() {
  return seedDatabase();
}
