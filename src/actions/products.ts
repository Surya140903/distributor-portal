"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { boolToInt, execute, queryAll, withTransaction } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { adjustProductStock } from "@/lib/db/inventory";
import { notifyDistributors } from "@/lib/db/notifications";
import { getProduct } from "@/lib/db/queries";
import type { PriceChangeFrequency, PriceChangeType } from "@/lib/types";
import { formatINR } from "@/lib/utils";

export async function upsertCategory(formData: FormData) {
  await requireUser("HEAD");
  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "").trim() || null;
  if (!name) return { error: "Category name is required." };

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

async function saveImage(file: File | null) {
  if (!file || file.size <= 0) return null;
  if (file.size > 900_000) {
    throw new Error("Image too large (max 900KB for free hosting)");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const mime = file.type || "image/jpeg";
  return `data:${mime};base64,${buffer.toString("base64")}`;
}

export async function upsertProduct(formData: FormData) {
  const user = await requireUser("HEAD");

  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "").trim() || null;
  const sku = String(formData.get("sku") || "").trim();
  const categoryId = String(formData.get("category_id") || "") || null;
  const price = Number(formData.get("price"));
  const stockQty = Number(formData.get("stock_qty"));
  const lowStockThreshold = Number(formData.get("low_stock_threshold") || 10);
  const isActive =
    formData.get("is_active") === "on" || formData.get("is_active") === "true";
  const existingImage =
    String(formData.get("existing_image_path") || "") || null;
  const imageFile = formData.get("image") as File | null;

  if (!name || !sku) return { error: "Name and SKU are required." };
  if (!Number.isFinite(price) || price < 0) return { error: "Invalid price." };
  if (!Number.isFinite(stockQty) || stockQty < 0) {
    return { error: "Invalid stock quantity." };
  }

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
  const user = await requireUser("HEAD");
  const productId = String(formData.get("product_id") || "");
  const quantity = Number(formData.get("quantity"));
  const note = String(formData.get("note") || "").trim() || null;

  if (!productId) return { error: "Product is required." };
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { error: "Enter a positive quantity." };
  }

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
  await requireUser("HEAD");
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
  const user = await requireUser("HEAD");

  const changeType = String(formData.get("change_type") || "") as PriceChangeType;
  const frequencyRaw = String(formData.get("frequency") || "adhoc");
  const frequency = (
    ["weekly", "monthly", "adhoc"].includes(frequencyRaw)
      ? frequencyRaw
      : "adhoc"
  ) as PriceChangeFrequency;
  const value = Number(formData.get("value"));
  const note = String(formData.get("note") || "").trim() || null;
  const scope = String(formData.get("scope") || "all");
  const productId = String(formData.get("product_id") || "");
  const categoryId = String(formData.get("category_id") || "");
  const notifyDealers = formData.get("notify_dealers") === "on";

  if (!["set", "percent", "amount"].includes(changeType)) {
    return { error: "Choose how to change the price." };
  }
  if (!Number.isFinite(value)) {
    return { error: "Enter a valid price adjustment value." };
  }
  if (changeType === "set" && value < 0) {
    return { error: "New price cannot be negative." };
  }
  if (changeType === "percent" && value === 0) {
    return { error: "Percent change cannot be zero." };
  }
  if (changeType === "amount" && value === 0) {
    return { error: "Amount change cannot be zero." };
  }

  let products: Array<Record<string, unknown>>;
  if (scope === "product") {
    if (!productId) return { error: "Select a product." };
    const row = await getProduct(productId);
    if (!row) return { error: "Product not found." };
    products = [{ id: row.id, name: row.name, price: row.price }];
  } else if (scope === "category") {
    if (!categoryId) return { error: "Select a category." };
    products = await queryAll(
      `SELECT id, name, price FROM products WHERE category_id = ? AND is_active = 1`,
      [categoryId]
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
