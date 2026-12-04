import { getDb } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { maybeEmitStockAlerts } from "@/lib/db/inventory";
import {
  createNotification,
  notifyHeads,
} from "@/lib/db/notifications";
import type { OrderStatus } from "@/lib/types";

function nextOrderNumber() {
  const d = new Date();
  const stamp = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const rand = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  return `ORD-${stamp}${rand}`;
}

export function placeOrder(
  distributorId: string,
  items: { product_id: string; quantity: number }[],
  notes?: string | null
) {
  if (!items.length) throw new Error("Order must contain at least one item");

  const db = getDb();
  const dist = db
    .prepare(
      `SELECT * FROM users WHERE id = ? AND role = 'DISTRIBUTOR' AND is_active = 1`
    )
    .get(distributorId) as
    | { id: string; full_name: string; phone_number: string | null }
    | undefined;
  if (!dist) throw new Error("Only active distributors can place orders");

  const orderId = newId();
  const orderNumber = nextOrderNumber();
  const stamp = nowIso();

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO orders (
        id, order_number, distributor_id, status, total_amount, notes, created_at, updated_at, stock_restored
      ) VALUES (?, ?, ?, 'pending', 0, ?, ?, ?, 0)`
    ).run(orderId, orderNumber, distributorId, notes || null, stamp, stamp);

    let total = 0;

    for (const item of items) {
      if (!item.quantity || item.quantity <= 0) {
        throw new Error("Invalid quantity");
      }

      const product = db
        .prepare(
          `SELECT * FROM products WHERE id = ? AND is_active = 1`
        )
        .get(item.product_id) as
        | {
            id: string;
            name: string;
            sku: string;
            price: number;
            stock_qty: number;
            low_stock_threshold: number;
          }
        | undefined;

      if (!product) throw new Error("Product not found or inactive");
      if (product.stock_qty < item.quantity) {
        throw new Error(
          `Insufficient stock for ${product.name} (available: ${product.stock_qty}, requested: ${item.quantity})`
        );
      }

      const oldQty = product.stock_qty;
      const newQty = oldQty - item.quantity;
      const lineTotal = product.price * item.quantity;
      total += lineTotal;

      db.prepare(
        `UPDATE products SET stock_qty = ?, updated_at = ? WHERE id = ?`
      ).run(newQty, stamp, product.id);

      db.prepare(
        `INSERT INTO order_items (
          id, order_id, product_id, product_name, product_sku, unit_price, quantity, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        newId(),
        orderId,
        product.id,
        product.name,
        product.sku,
        product.price,
        item.quantity,
        lineTotal
      );

      db.prepare(
        `INSERT INTO inventory_transactions (
          id, product_id, delta, reason, order_id, actor_id, note, stock_after, created_at
        ) VALUES (?, ?, ?, 'order_reserve', ?, ?, ?, ?, ?)`
      ).run(
        newId(),
        product.id,
        -item.quantity,
        orderId,
        distributorId,
        `Reserved for order ${orderNumber}`,
        newQty,
        stamp
      );

      maybeEmitStockAlerts(
        product.id,
        product.name,
        product.low_stock_threshold,
        oldQty,
        newQty
      );
    }

    db.prepare(
      `UPDATE orders SET total_amount = ?, updated_at = ? WHERE id = ?`
    ).run(total, stamp, orderId);

    notifyHeads(
      "new_order",
      `New pending order ${orderNumber}`,
      `${dist.full_name} placed order ${orderNumber} for ₹${total}.`,
      {
        order_id: orderId,
        order_number: orderNumber,
        distributor_id: distributorId,
        distributor_name: dist.full_name,
        distributor_phone: dist.phone_number,
      }
    );

    return { id: orderId, order_number: orderNumber, total_amount: total };
  });

  return tx();
}

function restoreOrderStock(orderId: string, actorId: string) {
  const db = getDb();
  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId) as
    | { id: string; order_number: string; stock_restored: number }
    | undefined;
  if (!order) throw new Error("Order not found");
  if (order.stock_restored) return;

  const items = db
    .prepare(
      `SELECT * FROM order_items WHERE order_id = ? AND product_id IS NOT NULL`
    )
    .all(orderId) as {
    product_id: string;
    quantity: number;
  }[];

  const stamp = nowIso();
  for (const item of items) {
    const product = db
      .prepare(`SELECT * FROM products WHERE id = ?`)
      .get(item.product_id) as
      | {
          id: string;
          name: string;
          stock_qty: number;
          low_stock_threshold: number;
        }
      | undefined;
    if (!product) continue;

    const oldQty = product.stock_qty;
    const newQty = oldQty + item.quantity;
    db.prepare(
      `UPDATE products SET stock_qty = ?, updated_at = ? WHERE id = ?`
    ).run(newQty, stamp, product.id);

    db.prepare(
      `INSERT INTO inventory_transactions (
        id, product_id, delta, reason, order_id, actor_id, note, stock_after, created_at
      ) VALUES (?, ?, ?, 'order_restore', ?, ?, ?, ?, ?)`
    ).run(
      newId(),
      product.id,
      item.quantity,
      orderId,
      actorId,
      `Restored from order ${order.order_number}`,
      newQty,
      stamp
    );

    maybeEmitStockAlerts(
      product.id,
      product.name,
      product.low_stock_threshold,
      oldQty,
      newQty
    );
  }

  db.prepare(`UPDATE orders SET stock_restored = 1 WHERE id = ?`).run(orderId);
}

export function updateOrderStatus(
  orderId: string,
  newStatus: OrderStatus,
  actorId: string,
  actorRole: "HEAD" | "DISTRIBUTOR"
) {
  const db = getDb();

  const tx = db.transaction(() => {
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId) as
      | {
          id: string;
          order_number: string;
          distributor_id: string;
          status: OrderStatus;
        }
      | undefined;
    if (!order) throw new Error("Order not found");

    if (newStatus === "cancelled" && actorRole !== "HEAD") {
      if (order.distributor_id !== actorId) throw new Error("Not allowed");
      if (order.status !== "pending") {
        throw new Error("Distributors can only cancel pending orders");
      }
    } else if (actorRole !== "HEAD") {
      throw new Error("Only Head can update order status");
    }

    if (newStatus === "accepted" && order.status !== "pending") {
      throw new Error("Only pending orders can be accepted");
    }
    if (newStatus === "rejected" && order.status !== "pending") {
      throw new Error("Only pending orders can be rejected");
    }
    if (newStatus === "dispatched" && order.status !== "accepted") {
      throw new Error("Only accepted orders can be dispatched");
    }
    if (newStatus === "delivered" && order.status !== "dispatched") {
      throw new Error("Only dispatched orders can be marked delivered");
    }
    if (newStatus === "cancelled") {
      if (!["pending", "accepted"].includes(order.status)) {
        throw new Error("Order cannot be cancelled in current status");
      }
      if (actorRole !== "HEAD" && order.status !== "pending") {
        throw new Error("Distributors can only cancel pending orders");
      }
    }

    if (newStatus === "rejected" || newStatus === "cancelled") {
      restoreOrderStock(orderId, actorId);
    }

    const stamp = nowIso();
    db.prepare(
      `UPDATE orders SET
        status = ?,
        updated_at = ?,
        accepted_at = CASE WHEN ? = 'accepted' THEN ? ELSE accepted_at END,
        dispatched_at = CASE WHEN ? = 'dispatched' THEN ? ELSE dispatched_at END,
        delivered_at = CASE WHEN ? = 'delivered' THEN ? ELSE delivered_at END,
        rejected_at = CASE WHEN ? = 'rejected' THEN ? ELSE rejected_at END,
        cancelled_at = CASE WHEN ? = 'cancelled' THEN ? ELSE cancelled_at END,
        cancelled_by = CASE WHEN ? = 'cancelled' THEN ? ELSE cancelled_by END
      WHERE id = ?`
    ).run(
      newStatus,
      stamp,
      newStatus,
      stamp,
      newStatus,
      stamp,
      newStatus,
      stamp,
      newStatus,
      stamp,
      newStatus,
      stamp,
      newStatus,
      actorId,
      orderId
    );

    createNotification(
      order.distributor_id,
      "order_status",
      `Order ${order.order_number} is now ${newStatus}`,
      `Your order ${order.order_number} status changed to ${newStatus}.`,
      { order_id: order.id, status: newStatus }
    );
  });

  tx();
}
