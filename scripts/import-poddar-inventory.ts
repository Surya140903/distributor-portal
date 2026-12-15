/**
 * Import Poddar pipe catalog into inventory.
 * Replaces sample food products; upserts by SKU.
 *
 *   npx tsx scripts/import-poddar-inventory.ts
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
  product_code: string;
  material: string;
  description: string;
};

const CATEGORY_IMAGES: Record<string, string> = {
  "CPVC Gold": "/brand/section-cpvc-hero.jpg",
  "uPVC Gold": "/brand/section-upvc.jpg",
  SWR: "/brand/section-swr.jpg",
  "UGD FoamcoreOne": "/brand/section-ugd.jpg",
  "Agri Gold": "/brand/section-agri.jpg",
  "Plastic Taps (PTMT)": "/brand/section-taps.jpg",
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
  const size = row.size.trim();
  if (!size) return base;
  return `${base} — ${size}"`;
}

function buildDescription(row: CatalogRow) {
  const bits = [row.description, row.material && `Material: ${row.material}`]
    .filter(Boolean)
    .map(String);
  if (row.size_cm) bits.push(`Size (cm): ${row.size_cm}`);
  if (row.product_code) bits.push(`Catalog code: ${row.product_code}`);
  bits.push("Imported from Poddar Trade Preview 2026 — set price before selling.");
  return bits.join(" · ");
}

async function main() {
  const jsonPath = path.join(process.cwd(), "data", "poddar-inventory.json");
  if (!fs.existsSync(jsonPath)) {
    throw new Error(`Missing ${jsonPath}. Generate it from the Excel first.`);
  }

  const rows = JSON.parse(fs.readFileSync(jsonPath, "utf8")) as CatalogRow[];
  const valid = rows.filter((r) => {
    const name = (r.product_name || "").trim();
    if (!name || !r.sku || name.length < 4) return false;
    if (name.startsWith("(") || name.endsWith(")")) return false;
    if (/^(and |with |for |both |side |type |size |sch\b|sdr\b|class )/i.test(name)) {
      return false;
    }
    return true;
  });
  console.log(`Loaded ${valid.length} catalog rows (from ${rows.length})`);

  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  const dbPath = path.join(process.cwd(), "data", "riyaz.db");
  const client = url
    ? createClient({ url, authToken })
    : createClient({ url: `file:${dbPath}` });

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

  for (const name of Object.keys(CATEGORY_BLURBS)) {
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
      args: [id, name, CATEGORY_BLURBS[name], stamp],
    });
    categoryIds.set(name, id);
  }

  // Remove old grocery sample SKUs if present
  for (const sku of ["RICE-25", "OIL-5L", "FLOUR-10"]) {
    await client.execute({
      sql: `DELETE FROM products WHERE sku = ?`,
      args: [sku],
    });
  }

  let inserted = 0;
  let updated = 0;

  for (const row of valid) {
    const categoryId = categoryIds.get(row.category) ?? null;
    const imagePath = CATEGORY_IMAGES[row.category] ?? "/brand/cover-hero.jpg";
    const name = displayName(row);
    const description = buildDescription(row);
    const sku = row.sku.slice(0, 120);

    const existing = await client.execute({
      sql: `SELECT id FROM products WHERE sku = ? LIMIT 1`,
      args: [sku],
    });

    if (existing.rows[0]?.id) {
      await client.execute({
        sql: `UPDATE products SET
          name = ?, description = ?, category_id = ?, image_path = ?,
          is_active = 1, updated_at = ?
         WHERE id = ?`,
        args: [
          name,
          description,
          categoryId,
          imagePath,
          stamp,
          String(existing.rows[0].id),
        ],
      });
      updated += 1;
    } else {
      const id = newId();
      await client.execute({
        sql: `INSERT INTO products (
          id, name, description, sku, category_id, price, stock_qty,
          low_stock_threshold, image_path, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 0, 0, 10, ?, 1, ?, ?)`,
        args: [id, name, description, sku, categoryId, imagePath, stamp, stamp],
      });
      inserted += 1;
    }
  }

  const count = await client.execute(`SELECT COUNT(*) AS c FROM products`);
  console.log(
    `Done. inserted=${inserted} updated=${updated} total_products=${count.rows[0]?.c}`
  );
  console.log(
    "Note: prices and stock are 0 — set them in Admin → Inventory before selling."
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
