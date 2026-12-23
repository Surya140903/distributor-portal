"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/auth";
import { execute } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { notifyHeads } from "@/lib/db/notifications";
import { getProduct } from "@/lib/db/queries";
import { parseOrError, stockRequestSchema } from "@/lib/validation";

export async function createStockRequest(formData: FormData) {
  const user = await requireUser("DISTRIBUTOR");
  const parsed = parseOrError(stockRequestSchema, {
    product_id: String(formData.get("product_id") || ""),
    requested_qty: formData.get("requested_qty"),
    message: String(formData.get("message") || ""),
  });
  if (!parsed.ok) return { error: parsed.error };

  const {
    product_id: productId,
    requested_qty: requestedQty,
    message,
  } = parsed.data;

  const product = await getProduct(productId);
  if (!product || !product.is_active) return { error: "Product not found." };

  const id = newId();
  await execute(
    `INSERT INTO stock_requests (
      id, distributor_id, product_id, requested_qty, available_qty_at_request,
      message, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'open', ?)`,
    [
      id,
      user.id,
      productId,
      requestedQty,
      product.stock_qty,
      message,
      nowIso(),
    ]
  );

  await notifyHeads(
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
  await requireAdmin();
  await execute(
    `UPDATE stock_requests SET status = 'closed', closed_at = ? WHERE id = ?`,
    [nowIso(), id]
  );
  revalidatePath("/admin/stock-requests");
  return { success: true };
}
