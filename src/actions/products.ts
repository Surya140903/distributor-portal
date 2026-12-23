"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { boolToInt, execute, queryAll, withTransaction } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { adjustProductStock } from "@/lib/db/inventory";
import { notifyDistributors } from "@/lib/db/notifications";
import { getProduct } from "@/lib/db/queries";
import type { PriceChangeType } from "@/lib/types";
import { formatINR } from "@/lib/utils";
import {
  parseOrError,
  priceChangeSchema,
  restockSchema,
  upsertCategorySchema,
  upsertProductSchema,
} from "@/lib/validation";

export async function upsertCategory(formData: FormData) {
  await requireAdmin();
  const parsed = parseOrError(upsertCategorySchema, {
    id: String(formData.get("id") || ""),
    name: String(formData.get("name") || ""),
    description: String(formData.get("description") || ""),
  });
  if (!parsed.ok) return { error: parsed.error };

  const { id, name, description } = parsed.data;

  if (id) {
    await execute(
      `UPDATE categories SET name = ?, description = ? WHERE id = ?`,
      [name, description, id]
    );
  } else {
    await execute(
      `INSERT INTO categories (id, name, description, created_at) VALUES (?, ?, ?, ?)`,
      [newId(), name, description, nowIso()]
    );
  }

  revalidatePath("/admin/inventory");
  return { success: true };
}

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

async function saveImage(file: File | null) {
  if (!file || file.size <= 0) return null;
  if (file.size > 900_000) {
    throw new Error("Image too large (max 900KB for free hosting)");
  }
  const mime = file.type || "";
  if (!ALLOWED_IMAGE_TYPES.has(mime)) {
    throw new Error("Image must be JPEG, PNG, WebP, or GIF.");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  return `data:${mime};base64,${buffer.toString("base64")}`;
}

export async function upsertProduct(formData: FormData) {
  const user = await requireAdmin();

  const parsed = parseOrError(upsertProductSchema, {
    id: String(formData.get("id") || ""),
    name: String(formData.get("name") || ""),
    description: String(formData.get("description") || ""),
    sku: String(formData.get("sku") || ""),
    category_id: String(formData.get("category_id") || ""),
    price: formData.get("price"),
    stock_qty: formData.get("stock_qty"),
    low_stock_threshold: formData.get("low_stock_threshold") || 10,
    existing_image_path: String(formData.get("existing_image_path") || ""),
  });
  if (!parsed.ok) return { error: parsed.error };

  const {
    id,
    name,
    description,
    sku,
    category_id: categoryId,
    price,
    stock_qty: stockQty,
    low_stock_threshold: lowStockThreshold,
    existing_image_path: existingImage,
  } = parsed.data;

  const isActive =
    formData.get("is_active") === "on" || formData.get("is_active") === "true";
  const imageFile = formData.get("image") as File | null;

  let imagePath = existingImage;
  try {
    const uploaded = await saveImage(imageFile);
    if (uploaded) imagePath = uploaded;
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Failed to save product image.",
    };
  }

  const stamp = nowIso();

  try {
    if (id) {
      const current = await getProduct(id);
      if (!current) return { error: "Product not found." };

      await execute(
        `UPDATE products SET
          name = ?, description = ?, sku = ?, category_id = ?, price = ?,
          low_stock_threshold = ?, is_active = ?, image_path = ?, updated_at = ?
         WHERE id = ?`,
        [
          name,
          description,
          sku,
          categoryId,
          price,
          lowStockThreshold,
          boolToInt(isActive),
          imagePath,
          stamp,
          id,
        ]
      );

      if (current.stock_qty !== stockQty) {
        const delta = stockQty - current.stock_qty;
        await adjustProductStock(
          id,
          delta,
          delta > 0 ? "restock" : "admin_adjust",
          user.id,
          "Updated via product form"
        );
      }
    } else {
      const productId = newId();
      await execute(
        `INSERT INTO products (
          id, name, description, sku, category_id, price, stock_qty,
          low_stock_threshold, image_path, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
        [
          productId,
          name,
          description,
          sku,
          categoryId,
          price,
          lowStockThreshold,
          imagePath,
          boolToInt(isActive),
          stamp,
          stamp,
        ]
      );

      if (stockQty > 0) {
        await adjustProductStock(
          productId,
          stockQty,
          "initial",
          user.id,
          "Initial stock"
        );
      }
    }
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Failed to save product.",
    };
  }

  revalidatePath("/admin/inventory");
  revalidatePath("/distributor/catalog");
  return { success: true };
}

export async function restockProduct(formData: FormData) {
  const user = await requireAdmin();
  const parsed = parseOrError(restockSchema, {
    product_id: String(formData.get("product_id") || ""),
    quantity: formData.get("quantity"),
    note: String(formData.get("note") || ""),
  });
  if (!parsed.ok) return { error: parsed.error };

  const { product_id: productId, quantity, note } = parsed.data;

  try {
    await adjustProductStock(productId, quantity, "restock", user.id, note);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Restock failed." };
  }

  revalidatePath("/admin/inventory");
  revalidatePath("/admin");
  revalidatePath("/distributor/catalog");
  revalidatePath("/admin/stock-requests");
  return { success: true };
}

export async function toggleProductActive(productId: string, isActive: boolean) {
  await requireAdmin();
  await execute(
    `UPDATE products SET is_active = ?, updated_at = ? WHERE id = ?`,
    [boolToInt(isActive), nowIso(), productId]
  );
  revalidatePath("/admin/inventory");
  revalidatePath("/distributor/catalog");
  return { success: true };
}

function roundPrice(value: number) {
  return Math.round(value * 100) / 100;
}

function computeNewPrice(
  oldPrice: number,
  changeType: PriceChangeType,
  value: number
) {
  if (changeType === "set") return roundPrice(value);
  if (changeType === "percent") {
    return roundPrice(oldPrice * (1 + value / 100));
  }
  return roundPrice(oldPrice + value);
}

export async function applyPriceChanges(formData: FormData) {
  const user = await requireAdmin();

  const parsed = parseOrError(priceChangeSchema, {
    change_type: String(formData.get("change_type") || ""),
    frequency: String(formData.get("frequency") || "adhoc"),
    value: formData.get("value"),
    note: String(formData.get("note") || ""),
    scope: String(formData.get("scope") || "all"),
    product_id: String(formData.get("product_id") || ""),
    category_id: String(formData.get("category_id") || ""),
    notify_dealers: formData.get("notify_dealers") === "on",
  });
  if (!parsed.ok) return { error: parsed.error };

  const {
    change_type: changeType,
    frequency,
    value,
    note,
    scope,
    product_id: productId,
    category_id: categoryId,
    notify_dealers: notifyDealers,
  } = parsed.data;

  let products: Array<Record<string, unknown>>;
  if (scope === "product") {
    const row = await getProduct(productId || "");
    if (!row) return { error: "Product not found." };
    products = [{ id: row.id, name: row.name, price: row.price }];
  } else if (scope === "category") {
    products = await queryAll(
      `SELECT id, name, price FROM products WHERE category_id = ? AND is_active = 1`,
      [categoryId || ""]
    );
  } else {
    products = await queryAll(
      `SELECT id, name, price FROM products WHERE is_active = 1`
    );
  }

  if (products.length === 0) {
    return { error: "No products matched this price update." };
  }

  const stamp = nowIso();
  const updated: Array<{ name: string; oldPrice: number; newPrice: number }> =
    [];

  try {
    await withTransaction(async () => {
      for (const product of products) {
        const id = String(product.id);
        const oldPrice = Number(product.price);
        const newPrice = computeNewPrice(oldPrice, changeType, value);
        if (newPrice < 0) {
          throw new Error(`Price for ${product.name} would become negative.`);
        }
        if (newPrice === oldPrice) continue;

        await execute(
          `UPDATE products SET price = ?, updated_at = ? WHERE id = ?`,
          [newPrice, stamp, id]
        );
        await execute(
          `INSERT INTO price_changes (
            id, product_id, old_price, new_price, change_type, frequency, note, actor_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            newId(),
            id,
            oldPrice,
            newPrice,
            changeType,
            frequency,
            note,
            user.id,
            stamp,
          ]
        );
        updated.push({
          name: String(product.name),
          oldPrice,
          newPrice,
        });
      }
    });
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Failed to update prices.",
    };
  }

  if (updated.length === 0) {
    return { error: "No prices changed — values already match." };
  }

  if (notifyDealers) {
    const freqLabel =
      frequency === "weekly"
        ? "Weekly"
        : frequency === "monthly"
          ? "Monthly"
          : "Market";
    const preview = updated
      .slice(0, 5)
      .map(
        (u) =>
          `${u.name}: ${formatINR(u.oldPrice)} → ${formatINR(u.newPrice)}`
      )
      .join("; ");
    const more =
      updated.length > 5 ? ` (+${updated.length - 5} more)` : "";
    await notifyDistributors(
      "price_change",
      `${freqLabel} price update`,
      `${updated.length} product price${updated.length === 1 ? "" : "s"} updated for market rates. ${preview}${more}`,
      { count: updated.length, frequency }
    );
  }

  revalidatePath("/admin/inventory");
  revalidatePath("/distributor/catalog");
  revalidatePath("/distributor");
  revalidatePath("/distributor/notifications");
  return { success: true, updated: updated.length };
}
