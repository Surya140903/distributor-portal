import { execute, queryAll, queryOne, withTransaction } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { maybeEmitStockAlerts } from "@/lib/db/inventory";
import {
  createNotification,
  notifyHeads,
} from "@/lib/db/notifications";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/types";

function nextOrderNumber() {
  const d = new Date();
  const stamp = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const rand = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  return `ORD-${stamp}${rand}`;
}

export async function placeOrder(
  distributorId: string,
  items: { product_id: string; quantity: number }[],
  notes?: string | null
) {
  if (!items.length) throw new Error("Order must contain at least one item");

  return withTransaction(async () => {
    const dist = await queryOne(
      `SELECT * FROM users WHERE id = ? AND role = 'DISTRIBUTOR' AND is_active = 1`,
      [distributorId]
    );
    if (!dist) throw new Error("Only active dealers can place orders");

    const orderId = newId();
    const orderNumber = nextOrderNumber();
    const stamp = nowIso();

    await execute(
      `INSERT INTO orders (
        id, order_number, distributor_id, status, total_amount, amount_paid, payment_status,
        notes, created_at, updated_at, stock_restored
      ) VALUES (?, ?, ?, 'pending', 0, 0, 'pending', ?, ?, ?, 0)`,
      [orderId, orderNumber, distributorId, notes || null, stamp, stamp]
    );

    let total = 0;

    for (const item of items) {
      if (!item.quantity || item.quantity <= 0) {
        throw new Error("Invalid quantity");
      }

      const product = await queryOne(
        `SELECT * FROM products WHERE id = ? AND is_active = 1`,
        [item.product_id]
      );

      if (!product) throw new Error("Product not found or inactive");
      if (Number(product.stock_qty) < item.quantity) {
        throw new Error(
          `Insufficient stock for ${product.name} (available: ${product.stock_qty}, requested: ${item.quantity})`
        );
      }

      const oldQty = Number(product.stock_qty);
      const newQty = oldQty - item.quantity;
      const lineTotal = Number(product.price) * item.quantity;
      total += lineTotal;

      await execute(
        `UPDATE products SET stock_qty = ?, updated_at = ? WHERE id = ?`,
        [newQty, stamp, String(product.id)]
      );

      await execute(
        `INSERT INTO order_items (
          id, order_id, product_id, product_name, product_sku, unit_price, quantity, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          newId(),
          orderId,
          String(product.id),
          String(product.name),
          String(product.sku),
          Number(product.price),
          item.quantity,
          lineTotal,
        ]
      );

      await execute(
        `INSERT INTO inventory_transactions (
          id, product_id, delta, reason, order_id, actor_id, note, stock_after, created_at
        ) VALUES (?, ?, ?, 'order_reserve', ?, ?, ?, ?, ?)`,
        [
          newId(),
          String(product.id),
          -item.quantity,
          orderId,
          distributorId,
          `Reserved for order ${orderNumber}`,
          newQty,
          stamp,
        ]
      );

      await maybeEmitStockAlerts(
        String(product.id),
        String(product.name),
        Number(product.low_stock_threshold),
        oldQty,
        newQty
      );
    }

    await execute(
      `UPDATE orders SET total_amount = ?, updated_at = ? WHERE id = ?`,
      [total, stamp, orderId]
    );

    await notifyHeads(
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
}

async function restoreOrderStock(orderId: string, actorId: string) {
  const order = await queryOne(`SELECT * FROM orders WHERE id = ?`, [orderId]);
  if (!order) throw new Error("Order not found");
  if (order.stock_restored) return;

  const items = await queryAll(
    `SELECT * FROM order_items WHERE order_id = ? AND product_id IS NOT NULL`,
    [orderId]
  );

  const stamp = nowIso();
  for (const item of items) {
    const product = await queryOne(`SELECT * FROM products WHERE id = ?`, [
      String(item.product_id),
    ]);
    if (!product) continue;

    const oldQty = Number(product.stock_qty);
    const newQty = oldQty + Number(item.quantity);
    await execute(
      `UPDATE products SET stock_qty = ?, updated_at = ? WHERE id = ?`,
      [newQty, stamp, String(product.id)]
    );

    await execute(
      `INSERT INTO inventory_transactions (
        id, product_id, delta, reason, order_id, actor_id, note, stock_after, created_at
      ) VALUES (?, ?, ?, 'order_restore', ?, ?, ?, ?, ?)`,
      [
        newId(),
        String(product.id),
        Number(item.quantity),
        orderId,
        actorId,
        `Restored from order ${order.order_number}`,
        newQty,
        stamp,
      ]
    );

    await maybeEmitStockAlerts(
      String(product.id),
      String(product.name),
      Number(product.low_stock_threshold),
      oldQty,
      newQty
    );
  }

  await execute(`UPDATE orders SET stock_restored = 1 WHERE id = ?`, [
    orderId,
  ]);
}

export async function updateOrderStatus(
  orderId: string,
  newStatus: OrderStatus,
  actorId: string,
  actorRole: "ABOVE_HEAD" | "HEAD" | "DISTRIBUTOR"
) {
  await withTransaction(async () => {
    const order = await queryOne(`SELECT * FROM orders WHERE id = ?`, [
      orderId,
    ]);
    if (!order) throw new Error("Order not found");

    const status = String(order.status) as OrderStatus;
    const isAdmin = actorRole === "HEAD" || actorRole === "ABOVE_HEAD";

    if (newStatus === "cancelled" && !isAdmin) {
      if (String(order.distributor_id) !== actorId) {
        throw new Error("Not allowed");
      }
      if (status !== "pending") {
        throw new Error("Dealers can only cancel pending orders");
      }
    } else if (!isAdmin) {
      throw new Error("Only Head or Above Head Admin can update order status");
    }

    if (newStatus === "accepted" && status !== "pending") {
      throw new Error("Only pending orders can be accepted");
    }
    if (newStatus === "rejected" && status !== "pending") {
      throw new Error("Only pending orders can be rejected");
    }
    if (newStatus === "dispatched" && status !== "accepted") {
      throw new Error("Only accepted orders can be dispatched");
    }
    if (newStatus === "delivered" && status !== "dispatched") {
      throw new Error("Only dispatched orders can be marked delivered");
    }
    if (newStatus === "cancelled") {
      if (!["pending", "accepted"].includes(status)) {
        throw new Error("Order cannot be cancelled in current status");
      }
      if (!isAdmin && status !== "pending") {
        throw new Error("Dealers can only cancel pending orders");
      }
    }

    if (newStatus === "rejected" || newStatus === "cancelled") {
      await restoreOrderStock(orderId, actorId);
    }

    const stamp = nowIso();
    await execute(
      `UPDATE orders SET
        status = ?,
        updated_at = ?,
        accepted_at = CASE WHEN ? = 'accepted' THEN ? ELSE accepted_at END,
        dispatched_at = CASE WHEN ? = 'dispatched' THEN ? ELSE dispatched_at END,
        delivered_at = CASE WHEN ? = 'delivered' THEN ? ELSE delivered_at END,
        rejected_at = CASE WHEN ? = 'rejected' THEN ? ELSE rejected_at END,
        cancelled_at = CASE WHEN ? = 'cancelled' THEN ? ELSE cancelled_at END,
        cancelled_by = CASE WHEN ? = 'cancelled' THEN ? ELSE cancelled_by END
      WHERE id = ?`,
      [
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
        orderId,
      ]
    );

    const statusLabel = ORDER_STATUS_LABELS[newStatus];
    await createNotification(
      String(order.distributor_id),
      "order_status",
      `Order ${order.order_number} is now ${statusLabel}`,
      `Your order ${order.order_number} status changed to ${statusLabel}.`,
      { order_id: order.id, status: newStatus }
    );
  });
}
