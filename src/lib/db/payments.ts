import { execute, queryAll, queryOne, withTransaction } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { mapPayment } from "@/lib/db/mappers";
import { createNotification } from "@/lib/db/notifications";
import {
  derivePaymentStatus,
  orderBalanceDue,
  type Payment,
  type PaymentStatus,
  type User,
} from "@/lib/types";

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export async function listPaymentsForOrder(orderId: string): Promise<Payment[]> {
  const rows = await queryAll(
    `SELECT p.*,
            o.order_number AS order_number,
            d.full_name AS distributor_name,
            c.full_name AS confirmed_by_name
     FROM payments p
     JOIN orders o ON o.id = p.order_id
     JOIN users d ON d.id = p.distributor_id
     JOIN users c ON c.id = p.confirmed_by
     WHERE p.order_id = ?
     ORDER BY p.confirmed_at DESC`,
    [orderId]
  );
  return rows.map(mapPayment);
}

export async function listPaymentHistory(filters?: {
  distributorId?: string;
  headId?: string;
  limit?: number;
}): Promise<Payment[]> {
  let sql = `
    SELECT p.*,
           o.order_number AS order_number,
           d.full_name AS distributor_name,
           c.full_name AS confirmed_by_name
    FROM payments p
    JOIN orders o ON o.id = p.order_id
    JOIN users d ON d.id = p.distributor_id
    JOIN users c ON c.id = p.confirmed_by
    WHERE 1=1
  `;
  const params: Array<string | number> = [];

  if (filters?.distributorId) {
    sql += ` AND p.distributor_id = ?`;
    params.push(filters.distributorId);
  }
  if (filters?.headId) {
    sql += ` AND d.head_id = ?`;
    params.push(filters.headId);
  }

  sql += ` ORDER BY p.confirmed_at DESC LIMIT ?`;
  params.push(filters?.limit ?? 100);

  const rows = await queryAll(sql, params);
  return rows.map(mapPayment);
}

export type PayableOrderFilters = {
  paymentStatus?: PaymentStatus | "outstanding";
  distributorId?: string;
  headId?: string;
  orderNumber?: string;
  q?: string;
};

export async function listPayableOrders(filters?: PayableOrderFilters) {
  let sql = `
    SELECT o.*,
           d.full_name AS dealer_name,
           d.company_name AS dealer_company,
           d.login_name AS dealer_login,
           d.head_id AS dealer_head_id,
           h.full_name AS head_name
    FROM orders o
    JOIN users d ON d.id = o.distributor_id
    LEFT JOIN users h ON h.id = d.head_id
    WHERE o.status NOT IN ('rejected', 'cancelled')
  `;
  const params: string[] = [];

  if (filters?.distributorId) {
    sql += ` AND o.distributor_id = ?`;
    params.push(filters.distributorId);
  }
  if (filters?.headId) {
    sql += ` AND d.head_id = ?`;
    params.push(filters.headId);
  }
  if (filters?.paymentStatus === "outstanding") {
    sql += ` AND o.payment_status IN ('pending', 'partial')`;
  } else if (filters?.paymentStatus) {
    sql += ` AND o.payment_status = ?`;
    params.push(filters.paymentStatus);
  }
  if (filters?.orderNumber) {
    sql += ` AND o.order_number LIKE ?`;
    params.push(`%${filters.orderNumber}%`);
  }
  if (filters?.q) {
    sql += ` AND (
      o.order_number LIKE ? OR
      d.full_name LIKE ? OR
      d.company_name LIKE ? OR
      d.login_name LIKE ?
    )`;
    const like = `%${filters.q}%`;
    params.push(like, like, like, like);
  }

  sql += ` ORDER BY
    CASE o.payment_status WHEN 'pending' THEN 0 WHEN 'partial' THEN 1 ELSE 2 END,
    o.created_at DESC`;

  return queryAll(sql, params);
}

export async function confirmPayment(input: {
  orderId: string;
  amount: number;
  note?: string | null;
  actor: User;
}) {
  const { canConfirmPayments } = await import("@/lib/roles");
  if (!canConfirmPayments(input.actor)) {
    throw new Error("Only Above Head Admin can confirm payments");
  }

  const amount = roundMoney(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Payment amount must be greater than zero");
  }

  return withTransaction(async () => {
    const order = await queryOne(`SELECT * FROM orders WHERE id = ?`, [
      input.orderId,
    ]);
    if (!order) throw new Error("Order not found");

    const status = String(order.status);
    if (status === "rejected" || status === "cancelled") {
      throw new Error("Cannot confirm payment for a closed order");
    }

    const total = Number(order.total_amount);
    const alreadyPaid = Number(order.amount_paid ?? 0);
    const balance = roundMoney(Math.max(0, total - alreadyPaid));

    if (balance <= 0) {
      throw new Error("This order is already fully paid");
    }
    if (amount > balance + 0.009) {
      throw new Error(
        `Amount exceeds balance due (${balance.toFixed(2)})`
      );
    }

    const stamp = nowIso();
    const paymentId = newId();
    const newPaid = roundMoney(alreadyPaid + amount);
    const paymentStatus = derivePaymentStatus(total, newPaid);

    await execute(
      `INSERT INTO payments (
        id, order_id, distributor_id, amount, note, confirmed_by, confirmed_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        paymentId,
        String(order.id),
        String(order.distributor_id),
        amount,
        input.note?.trim() || null,
        input.actor.id,
        stamp,
        stamp,
      ]
    );

    await execute(
      `UPDATE orders
       SET amount_paid = ?, payment_status = ?, updated_at = ?
       WHERE id = ?`,
      [newPaid, paymentStatus, stamp, String(order.id)]
    );

    await createNotification(
      String(order.distributor_id),
      "payment_confirmed",
      `Payment recorded for ${order.order_number}`,
      `A payment of ₹${amount.toFixed(2)} was confirmed against order ${order.order_number}. Balance due: ₹${Math.max(0, total - newPaid).toFixed(2)}.`,
      {
        order_id: String(order.id),
        order_number: String(order.order_number),
        payment_id: paymentId,
        amount,
        payment_status: paymentStatus,
      }
    );

    return {
      id: paymentId,
      amount,
      amount_paid: newPaid,
      balance_due: orderBalanceDue({
        total_amount: total,
        amount_paid: newPaid,
      }),
      payment_status: paymentStatus,
    };
  });
}

export type ReceivablesScope = {
  /** When set, restrict to dealers under this Head */
  headId?: string;
};

export async function getReceivablesSummary(scope?: ReceivablesScope) {
  let where = `o.status NOT IN ('rejected', 'cancelled')`;
  const params: string[] = [];
  if (scope?.headId) {
    where += ` AND d.head_id = ?`;
    params.push(scope.headId);
  }

  const row = await queryOne(
    `SELECT
       COUNT(*) AS order_count,
       COALESCE(SUM(o.total_amount), 0) AS total_order_value,
       COALESCE(SUM(o.amount_paid), 0) AS total_received,
       COALESCE(SUM(CASE
         WHEN o.total_amount > o.amount_paid
         THEN o.total_amount - o.amount_paid ELSE 0 END), 0) AS total_outstanding,
       SUM(CASE WHEN o.payment_status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
       SUM(CASE WHEN o.payment_status = 'partial' THEN 1 ELSE 0 END) AS partial_count,
       SUM(CASE WHEN o.payment_status = 'paid' THEN 1 ELSE 0 END) AS paid_count
     FROM orders o
     JOIN users d ON d.id = o.distributor_id
     WHERE ${where}`,
    params
  );

  return {
    orderCount: Number(row?.order_count ?? 0),
    totalOrderValue: Number(row?.total_order_value ?? 0),
    totalReceived: Number(row?.total_received ?? 0),
    totalOutstanding: Number(row?.total_outstanding ?? 0),
    pendingCount: Number(row?.pending_count ?? 0),
    partialCount: Number(row?.partial_count ?? 0),
    paidCount: Number(row?.paid_count ?? 0),
  };
}

export async function getDealerReceivables(scope?: ReceivablesScope) {
  const params: string[] = [];
  let dealerFilter = "";
  if (scope?.headId) {
    dealerFilter = `AND d.head_id = ?`;
    params.push(scope.headId);
  }

  const rows = await queryAll(
    `SELECT
       d.id AS distributor_id,
       d.full_name AS distributor_name,
       d.company_name AS company_name,
       d.login_name AS login_name,
       d.head_id AS head_id,
       h.full_name AS head_name,
       COUNT(o.id) AS order_count,
       COALESCE(SUM(o.total_amount), 0) AS total_order_value,
       COALESCE(SUM(o.amount_paid), 0) AS total_received,
       COALESCE(SUM(CASE
         WHEN o.total_amount > o.amount_paid
         THEN o.total_amount - o.amount_paid ELSE 0 END), 0) AS total_outstanding
     FROM users d
     LEFT JOIN users h ON h.id = d.head_id
     LEFT JOIN orders o
       ON o.distributor_id = d.id
      AND o.status NOT IN ('rejected', 'cancelled')
     WHERE d.role = 'DISTRIBUTOR'
       ${dealerFilter}
     GROUP BY d.id
     HAVING COUNT(o.id) > 0
     ORDER BY total_outstanding DESC, d.full_name ASC`,
    params
  );

  return rows.map((r) => ({
    distributorId: String(r.distributor_id),
    distributorName: String(r.distributor_name),
    companyName: (r.company_name as string) || null,
    loginName: String(r.login_name),
    headId: (r.head_id as string) || null,
    headName: (r.head_name as string) || null,
    orderCount: Number(r.order_count ?? 0),
    totalOrderValue: Number(r.total_order_value ?? 0),
    totalReceived: Number(r.total_received ?? 0),
    totalOutstanding: Number(r.total_outstanding ?? 0),
  }));
}

export async function getHeadReceivables() {
  const rows = await queryAll(
    `SELECT
       h.id AS head_id,
       h.full_name AS head_name,
       h.login_name AS head_login,
       COUNT(DISTINCT d.id) AS dealer_count,
       COUNT(o.id) AS order_count,
       COALESCE(SUM(o.total_amount), 0) AS total_order_value,
       COALESCE(SUM(o.amount_paid), 0) AS total_received,
       COALESCE(SUM(CASE
         WHEN o.total_amount > o.amount_paid
         THEN o.total_amount - o.amount_paid ELSE 0 END), 0) AS total_outstanding
     FROM users h
     LEFT JOIN users d ON d.head_id = h.id AND d.role = 'DISTRIBUTOR'
     LEFT JOIN orders o
       ON o.distributor_id = d.id
      AND o.status NOT IN ('rejected', 'cancelled')
     WHERE h.role = 'HEAD'
     GROUP BY h.id
     ORDER BY total_outstanding DESC, h.full_name ASC`
  );

  return rows.map((r) => ({
    headId: String(r.head_id),
    headName: String(r.head_name),
    headLogin: String(r.head_login),
    dealerCount: Number(r.dealer_count ?? 0),
    orderCount: Number(r.order_count ?? 0),
    totalOrderValue: Number(r.total_order_value ?? 0),
    totalReceived: Number(r.total_received ?? 0),
    totalOutstanding: Number(r.total_outstanding ?? 0),
  }));
}

export async function getDistributorPaymentStats(distributorId: string) {
  const row = await queryOne(
    `SELECT
       COUNT(*) AS order_count,
       COALESCE(SUM(total_amount), 0) AS total_order_value,
       COALESCE(SUM(amount_paid), 0) AS total_received,
       COALESCE(SUM(CASE
         WHEN total_amount > amount_paid
         THEN total_amount - amount_paid ELSE 0 END), 0) AS total_outstanding
     FROM orders
     WHERE distributor_id = ?
       AND status NOT IN ('rejected', 'cancelled')`,
    [distributorId]
  );

  return {
    orderCount: Number(row?.order_count ?? 0),
    totalOrderValue: Number(row?.total_order_value ?? 0),
    totalReceived: Number(row?.total_received ?? 0),
    totalOutstanding: Number(row?.total_outstanding ?? 0),
  };
}
