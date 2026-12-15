/**
 * Import catalog JSON + product images into inventory.
 *
 * Expects:
 *   data/catalog-build/inventory.json  (from Excel)
 *   public/uploads/products/*.jpg
 *
 *   npx tsx scripts/import-catalog-excel.ts
 */
import fs from "fs";
import path from "path";
import { createClient } from "@libsql/client";
import { SCHEMA_SQL } from "../src/lib/db/schema";
import { migrateDatabase } from "../src/lib/db/migrate";

type CatalogRow = {
  product_name: string;
  size: string;
  size_cm: string;
  sku: string;
  category: string;
  price: number;
  stock_qty: number;
  image_filename: string;
  description: string;
  product_code?: string;
  material?: string;
  source_page?: number | string;
};

const CATEGORY_BLURBS: Record<string, string> = {
  "CPVC Gold": "CPVC hot & cold water pipes and fittings",
  "uPVC Gold": "uPVC plumbing pipes and fittings",
  SWR: "Soil, waste & rainwater drainage systems",
  "UGD FoamcoreOne": "Underground drainage FoamcoreOne systems",
  "Agri Gold": "Agricultural irrigation & water distribution",
  "Plastic Taps (PTMT)": "PTMT plastic taps and fittings",
};

function newId() {
  return crypto.randomUUID();
}

function nowIso() {
  return new Date().toISOString();
}

function displayName(row: CatalogRow) {
  const base = row.product_name.trim();
  const size = String(row.size || "").trim();
  if (!size) return base;
  return `${base} — ${size}"`;
}

function buildDescription(row: CatalogRow) {
  const bits = [
    row.description,
    row.material && `Material: ${row.material}`,
    row.size_cm && `Size (cm): ${row.size_cm}`,
    row.product_code && `Catalog code: ${row.product_code}`,
    row.source_page && `Catalog page: ${row.source_page}`,
  ].filter(Boolean);
  return bits.join(" · ");
}

async function main() {
  const root = process.cwd();
  const jsonPath = path.join(root, "data", "catalog-build", "inventory.json");
  const imagesDir = path.join(root, "public", "uploads", "products");

  if (!fs.existsSync(jsonPath)) {
    throw new Error(`Missing ${jsonPath}`);
  }
  if (!fs.existsSync(imagesDir)) {
    throw new Error(`Missing images folder: ${imagesDir}`);
  }

  const rows = (JSON.parse(fs.readFileSync(jsonPath, "utf8")) as CatalogRow[]).filter(
    (r) => r.product_name && r.sku
  );
  console.log(`Rows to import: ${rows.length}`);

  const imageFiles = new Set(
    fs.readdirSync(imagesDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
  );
  console.log(`Image files available: ${imageFiles.size}`);

  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  const dbPath = path.join(root, "data", "riyaz.db");
  const client = url
    ? createClient({ url, authToken })
    : createClient({ url: `file:${dbPath}` });

  console.log(url ? "Target: Turso" : `Target: local ${dbPath}`);

  for (const statement of SCHEMA_SQL.split(";")
    .map((s) =>
      s
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("--"))
        .join("\n")
        .trim()
    )
    .filter(Boolean)) {
    await client.execute(statement);
  }
  await migrateDatabase(client);

  const stamp = nowIso();
  const categoryIds = new Map<string, string>();
  const categories = [...new Set(rows.map((r) => r.category).filter(Boolean))];

  for (const name of categories) {
    const existing = await client.execute({
      sql: `SELECT id FROM categories WHERE name = ? COLLATE NOCASE LIMIT 1`,
      args: [name],
    });
    if (existing.rows[0]?.id) {
      categoryIds.set(name, String(existing.rows[0].id));
      continue;
    }
    const id = newId();
    await client.execute({
      sql: `INSERT INTO categories (id, name, description, created_at) VALUES (?, ?, ?, ?)`,
      args: [id, name, CATEGORY_BLURBS[name] || name, stamp],
    });
    categoryIds.set(name, id);
  }

  await client.execute(`DELETE FROM inventory_transactions`);
  try {
    await client.execute(`DELETE FROM price_changes`);
  } catch {}
  try {
    await client.execute(`DELETE FROM stock_requests`);
  } catch {}
  await client.execute(`DELETE FROM products`);
  console.log("Cleared old products");

  let inserted = 0;
  let withImage = 0;
  let withoutImage = 0;

  for (const row of rows) {
    const categoryId = categoryIds.get(row.category) ?? null;
    const hasFile = Boolean(
      row.image_filename && imageFiles.has(row.image_filename)
    );
    const imagePath = hasFile
      ? `/uploads/products/${row.image_filename}`
      : null;
    if (hasFile) withImage += 1;
    else withoutImage += 1;

    const id = newId();
    const stock = Math.max(0, Math.floor(Number(row.stock_qty) || 0));
    await client.execute({
      sql: `INSERT INTO products (
        id, name, description, sku, category_id, price, stock_qty,
        low_stock_threshold, image_path, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0, 10, ?, 1, ?, ?)`,
      args: [
        id,
        displayName(row),
        buildDescription(row),
        row.sku.slice(0, 120),
        categoryId,
        Number.isFinite(Number(row.price)) ? Number(row.price) : 0,
        imagePath,
        stamp,
        stamp,
      ],
    });

    if (stock > 0) {
      await client.execute({
        sql: `UPDATE products SET stock_qty = ? WHERE id = ?`,
        args: [stock, id],
      });
      await client.execute({
        sql: `INSERT INTO inventory_transactions (
          id, product_id, delta, reason, order_id, actor_id, note, stock_after, created_at
        ) VALUES (?, ?, ?, 'initial', NULL, NULL, 'Catalog import', ?, ?)`,
        args: [newId(), id, stock, stock, stamp],
      });
    }

    inserted += 1;
    if (inserted % 250 === 0) console.log(`  … ${inserted}/${rows.length}`);
  }

  const count = await client.execute(`SELECT COUNT(*) AS c FROM products`);
  const imgCount = await client.execute(
    `SELECT COUNT(*) AS c FROM products WHERE image_path IS NOT NULL AND image_path != ''`
  );
  console.log(
    `Done. inserted=${inserted} db_total=${count.rows[0]?.c} db_with_images=${imgCount.rows[0]?.c}`
  );
  console.log(`Matched image files: ${withImage}; missing: ${withoutImage}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
