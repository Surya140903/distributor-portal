"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { notifyHeads } from "@/lib/db/notifications";
import { getProduct } from "@/lib/db/queries";

export async function createStockRequest(formData: FormData) {
  const user = await requireUser("DISTRIBUTOR");
  const productId = String(formData.get("product_id") || "");
  const requestedQty = Number(formData.get("requested_qty"));
  const message = String(formData.get("message") || "").trim() || null;

  if (!productId) return { error: "Product is required." };
  if (!Number.isFinite(requestedQty) || requestedQty <= 0) {
    return { error: "Enter a valid requested quantity." };
  }

  const product = getProduct(productId);
  if (!product || !product.is_active) return { error: "Product not found." };

  const id = newId();
  getDb()
    .prepare(
      `INSERT INTO stock_requests (
        id, distributor_id, product_id, requested_qty, available_qty_at_request,
        message, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'open', ?)`
    )
    .run(
      id,
      user.id,
      productId,
      requestedQty,
      product.stock_qty,
      message,
      nowIso()
    );

  notifyHeads(
    "stock_request",
    `Stock request from ${user.full_name}`,
    `${user.full_name} requested ${requestedQty} units of ${product.name} (available: ${product.stock_qty}).`,
    {
      stock_request_id: id,
      product_id: productId,
      product_name: product.name,
      requested_qty: requestedQty,
      available_qty: product.stock_qty,
      distributor_id: user.id,
      distributor_name: user.full_name,
    }
  );

  revalidatePath("/distributor/stock-requests");
  revalidatePath("/admin/stock-requests");
  revalidatePath("/admin");
  return { success: true };
}

export async function closeStockRequest(id: string) {
  await requireUser("HEAD");
  getDb()
    .prepare(
      `UPDATE stock_requests SET status = 'closed', closed_at = ? WHERE id = ?`
    )
    .run(nowIso(), id);
  revalidatePath("/admin/stock-requests");
  return { success: true };
}
