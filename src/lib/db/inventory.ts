import { execute, queryAll, queryOne } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import {
  createNotification,
  notifyDistributors,
} from "@/lib/db/notifications";
import type { InventoryReason } from "@/lib/types";

export async function maybeEmitStockAlerts(
  productId: string,
  productName: string,
  threshold: number,
  oldQty: number,
  newQty: number
) {
  if (oldQty > threshold && newQty <= threshold) {
    await execute(
      `INSERT INTO stock_alert_log (id, product_id, alert_type, threshold, stock_at_alert, created_at)
       VALUES (?, ?, 'low_stock', ?, ?, ?)`,
      [newId(), productId, threshold, newQty, nowIso()]
    );

    await notifyDistributors(
      "low_stock",
      `Stock Alert: ${productName}`,
      `Stock Alert: Product ${productName} is running low. Only ${newQty} units are currently available. Please place your order if required.`,
      { product_id: productId, stock_qty: newQty }
    );
  }

  if (oldQty <= 0 && newQty > 0) {
    await execute(
      `INSERT INTO stock_alert_log (id, product_id, alert_type, threshold, stock_at_alert, created_at)
       VALUES (?, ?, 'restock', NULL, ?, ?)`,
      [newId(), productId, newQty, nowIso()]
    );

    await notifyDistributors(
      "restock",
      `Back in stock: ${productName}`,
      `Good News! Product ${productName} is back in stock. You can now place your order through the distributor portal.`,
      { product_id: productId, stock_qty: newQty }
    );

    const openReqs = await queryAll(
      `SELECT id, distributor_id FROM stock_requests
       WHERE product_id = ? AND status = 'open'`,
      [productId]
    );

    const stamp = nowIso();
    for (const req of openReqs) {
      await execute(
        `UPDATE stock_requests SET status = 'fulfilled', fulfilled_at = ? WHERE id = ?`,
        [stamp, String(req.id)]
      );
      await createNotification(
        String(req.distributor_id),
        "stock_request_fulfilled",
        `Stock available: ${productName}`,
        `Your stock request for ${productName} can now be fulfilled. Available: ${newQty} units.`,
        {
          product_id: productId,
          stock_qty: newQty,
          stock_request_id: String(req.id),
        }
      );
    }
  }
}

export async function adjustProductStock(
  productId: string,
  delta: number,
  reason: InventoryReason,
  actorId: string | null,
  note: string | null = null
) {
  const product = await queryOne(`SELECT * FROM products WHERE id = ?`, [
    productId,
  ]);

  if (!product) throw new Error("Product not found");

  const oldQty = Number(product.stock_qty);
  const newQty = oldQty + delta;
  if (newQty < 0) throw new Error("Stock cannot go negative");

  const stamp = nowIso();
  await execute(
    `UPDATE products SET stock_qty = ?, updated_at = ? WHERE id = ?`,
    [newQty, stamp, productId]
  );

  await execute(
    `INSERT INTO inventory_transactions
      (id, product_id, delta, reason, order_id, actor_id, note, stock_after, created_at)
     VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
    [newId(), productId, delta, reason, actorId, note, newQty, stamp]
  );

  await maybeEmitStockAlerts(
    productId,
    String(product.name),
    Number(product.low_stock_threshold),
    oldQty,
    newQty
  );

  return newQty;
}
