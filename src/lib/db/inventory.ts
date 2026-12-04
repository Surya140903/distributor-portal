import { getDb } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import {
  createNotification,
  notifyDistributors,
} from "@/lib/db/notifications";
import type { InventoryReason } from "@/lib/types";

function maybeEmitStockAlerts(
  productId: string,
  productName: string,
  threshold: number,
  oldQty: number,
  newQty: number
) {
  const db = getDb();

  if (oldQty > threshold && newQty <= threshold) {
    db.prepare(
      `INSERT INTO stock_alert_log (id, product_id, alert_type, threshold, stock_at_alert, created_at)
       VALUES (?, ?, 'low_stock', ?, ?, ?)`
    ).run(newId(), productId, threshold, newQty, nowIso());

    notifyDistributors(
      "low_stock",
      `Stock Alert: ${productName}`,
      `Stock Alert: Product ${productName} is running low. Only ${newQty} units are currently available. Please place your order if required.`,
      { product_id: productId, stock_qty: newQty }
    );
  }

  if (oldQty <= 0 && newQty > 0) {
    db.prepare(
      `INSERT INTO stock_alert_log (id, product_id, alert_type, threshold, stock_at_alert, created_at)
       VALUES (?, ?, 'restock', NULL, ?, ?)`
    ).run(newId(), productId, newQty, nowIso());

    notifyDistributors(
      "restock",
      `Back in stock: ${productName}`,
      `Good News! Product ${productName} is back in stock. You can now place your order through the distributor portal.`,
      { product_id: productId, stock_qty: newQty }
    );

    const openReqs = db
      .prepare(
        `SELECT id, distributor_id FROM stock_requests
         WHERE product_id = ? AND status = 'open'`
      )
      .all(productId) as { id: string; distributor_id: string }[];

    const stamp = nowIso();
    for (const req of openReqs) {
      db.prepare(
        `UPDATE stock_requests SET status = 'fulfilled', fulfilled_at = ? WHERE id = ?`
      ).run(stamp, req.id);
      createNotification(
        req.distributor_id,
        "stock_request_fulfilled",
        `Stock available: ${productName}`,
        `Your stock request for ${productName} can now be fulfilled. Available: ${newQty} units.`,
        { product_id: productId, stock_qty: newQty, stock_request_id: req.id }
      );
    }
  }
}

export function adjustProductStock(
  productId: string,
  delta: number,
  reason: InventoryReason,
  actorId: string | null,
  note: string | null = null
) {
  const db = getDb();
  const product = db
    .prepare(`SELECT * FROM products WHERE id = ?`)
    .get(productId) as
    | {
        id: string;
        name: string;
        stock_qty: number;
        low_stock_threshold: number;
      }
    | undefined;

  if (!product) throw new Error("Product not found");

  const oldQty = product.stock_qty;
  const newQty = oldQty + delta;
  if (newQty < 0) throw new Error("Stock cannot go negative");

  const stamp = nowIso();
  db.prepare(
    `UPDATE products SET stock_qty = ?, updated_at = ? WHERE id = ?`
  ).run(newQty, stamp, productId);

  db.prepare(
    `INSERT INTO inventory_transactions
      (id, product_id, delta, reason, order_id, actor_id, note, stock_after, created_at)
     VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)`
  ).run(newId(), productId, delta, reason, actorId, note, newQty, stamp);

  maybeEmitStockAlerts(
    productId,
    product.name,
    product.low_stock_threshold,
    oldQty,
    newQty
  );

  return newQty;
}

export { maybeEmitStockAlerts };
