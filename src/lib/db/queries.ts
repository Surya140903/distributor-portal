import { queryAll, queryOne } from "@/lib/db";
import {
  mapCategory,
  mapInventoryTransaction,
  mapOrder,
  mapOrderItem,
  mapPriceChange,
  mapProduct,
  mapStockRequest,
  mapUser,
} from "@/lib/db/mappers";
import { listPaymentsForOrder } from "@/lib/db/payments";
import type {
  Category,
  InventoryTransaction,
  Order,
  OrderStatus,
  PriceChange,
  Product,
  StockRequest,
  User,
} from "@/lib/types";

export async function findUserByLogin(loginName: string) {
  const row = await queryOne(
    `SELECT * FROM users WHERE login_name = ? COLLATE NOCASE`,
    [loginName]
  );
  if (!row) return null;
  return {
    ...mapUser(row),
    password_hash: String(row.password_hash),
  };
}

export async function findUserById(id: string): Promise<User | null> {
  const row = await queryOne(`SELECT * FROM users WHERE id = ?`, [id]);
  return row ? mapUser(row) : null;
}

export async function listDistributors(opts?: {
  headId?: string;
}): Promise<User[]> {
  const rows = opts?.headId
    ? await queryAll(
        `SELECT * FROM users
         WHERE role = 'DISTRIBUTOR' AND head_id = ?
         ORDER BY created_at DESC`,
        [opts.headId]
      )
    : await queryAll(
        `SELECT * FROM users WHERE role = 'DISTRIBUTOR' ORDER BY created_at DESC`
      );
  return rows.map(mapUser);
}

export async function listHeads(): Promise<User[]> {
  const rows = await queryAll(
    `SELECT * FROM users WHERE role = 'HEAD' ORDER BY full_name ASC`
  );
  return rows.map(mapUser);
}

export async function listCategories(): Promise<Category[]> {
  const rows = await queryAll(`SELECT * FROM categories ORDER BY name`);
  return rows.map(mapCategory);
}

export async function listProducts(opts?: {
  activeOnly?: boolean;
}): Promise<Product[]> {
  const rows = opts?.activeOnly
    ? await queryAll(
        `SELECT * FROM products WHERE is_active = 1 ORDER BY name`
      )
    : await queryAll(`SELECT * FROM products ORDER BY created_at DESC`);

  const cats = Object.fromEntries(
    (await listCategories()).map((c) => [c.id, c])
  );
  return rows.map((r) =>
    mapProduct(r, r.category_id ? cats[String(r.category_id)] : null)
  );
}

export async function getProduct(id: string): Promise<Product | null> {
  const row = await queryOne(`SELECT * FROM products WHERE id = ?`, [id]);
  if (!row) return null;
  const cat = row.category_id
    ? (await listCategories()).find((c) => c.id === row.category_id) || null
    : null;
  return mapProduct(row, cat);
}

async function attachOrderExtras(
  row: Record<string, unknown>,
  opts?: { includePayments?: boolean }
): Promise<Order> {
  const items = (
    await queryAll(`SELECT * FROM order_items WHERE order_id = ?`, [
      String(row.id),
    ])
  ).map(mapOrderItem);

  const user = await findUserById(String(row.distributor_id));
  const payments = opts?.includePayments
    ? await listPaymentsForOrder(String(row.id))
    : undefined;

  return mapOrder(row, {
    order_items: items,
    users: user,
    profiles: user,
    payments,
  });
}

export async function listOrders(filters?: {
  status?: string;
  distributorId?: string;
  headId?: string;
}): Promise<Order[]> {
  let sql = `SELECT o.* FROM orders o`;
  const params: string[] = [];
  if (filters?.headId) {
    sql += ` JOIN users d ON d.id = o.distributor_id`;
  }
  sql += ` WHERE 1=1`;
  if (filters?.status) {
    sql += ` AND o.status = ?`;
    params.push(filters.status);
  }
  if (filters?.distributorId) {
    sql += ` AND o.distributor_id = ?`;
    params.push(filters.distributorId);
  }
  if (filters?.headId) {
    sql += ` AND d.head_id = ?`;
    params.push(filters.headId);
  }
  sql += ` ORDER BY o.created_at DESC`;
  const rows = await queryAll(sql, params);
  return Promise.all(rows.map((row) => attachOrderExtras(row)));
}

export async function getOrder(
  id: string,
  distributorId?: string,
  opts?: { includePayments?: boolean }
): Promise<Order | null> {
  const row = distributorId
    ? await queryOne(
        `SELECT * FROM orders WHERE id = ? AND distributor_id = ?`,
        [id, distributorId]
      )
    : await queryOne(`SELECT * FROM orders WHERE id = ?`, [id]);
  return row
    ? attachOrderExtras(row, {
        includePayments: opts?.includePayments ?? true,
      })
    : null;
}

export async function listStockRequests(opts?: {
  distributorId?: string;
}): Promise<StockRequest[]> {
  const rows = opts?.distributorId
    ? await queryAll(
        `SELECT * FROM stock_requests WHERE distributor_id = ? ORDER BY created_at DESC`,
        [opts.distributorId]
      )
    : await queryAll(
        `SELECT * FROM stock_requests ORDER BY created_at DESC`
      );

  return Promise.all(
    rows.map(async (r) => {
      const user = await findUserById(String(r.distributor_id));
      const product = await getProduct(String(r.product_id));
      return mapStockRequest(r, {
        users: user,
        profiles: user,
        products: product,
      });
    })
  );
}

export async function countActiveProducts() {
  const row = await queryOne(
    `SELECT COUNT(*) AS c FROM products WHERE is_active = 1`
  );
  return Number(row?.c ?? 0);
}

export async function countDistributors() {
  const row = await queryOne(
    `SELECT COUNT(*) AS c FROM users WHERE role = 'DISTRIBUTOR'`
  );
  return Number(row?.c ?? 0);
}

export async function countOrdersByStatus(status: OrderStatus) {
  const row = await queryOne(
    `SELECT COUNT(*) AS c FROM orders WHERE status = ?`,
    [status]
  );
  return Number(row?.c ?? 0);
}

export async function countOpenStockRequests() {
  const row = await queryOne(
    `SELECT COUNT(*) AS c FROM stock_requests WHERE status = 'open'`
  );
  return Number(row?.c ?? 0);
}

export async function distributorOrderTotals(ids: string[]) {
  const totals: Record<string, number> = {};
  if (!ids.length) return totals;
  const placeholders = ids.map(() => "?").join(",");
  const rows = await queryAll(
    `SELECT distributor_id, total_amount FROM orders
     WHERE distributor_id IN (${placeholders})
       AND status NOT IN ('rejected','cancelled')`,
    ids
  );
  for (const row of rows) {
    const id = String(row.distributor_id);
    totals[id] = (totals[id] || 0) + Number(row.total_amount);
  }
  return totals;
}

/** Dealers with no orders, stock requests, or payments can be hard-deleted. */
export async function distributorsWithoutHistory(
  ids: string[]
): Promise<Set<string>> {
  const unused = new Set(ids);
  if (!ids.length) return unused;
  const placeholders = ids.map(() => "?").join(",");

  const [orderRows, requestRows, paymentRows] = await Promise.all([
    queryAll(
      `SELECT DISTINCT distributor_id FROM orders
       WHERE distributor_id IN (${placeholders})`,
      ids
    ),
    queryAll(
      `SELECT DISTINCT distributor_id FROM stock_requests
       WHERE distributor_id IN (${placeholders})`,
      ids
    ),
    queryAll(
      `SELECT DISTINCT distributor_id FROM payments
       WHERE distributor_id IN (${placeholders})`,
      ids
    ),
  ]);

  for (const row of [...orderRows, ...requestRows, ...paymentRows]) {
    unused.delete(String(row.distributor_id));
  }
  return unused;
}

export async function sumOrderValue(filters?: {
  status?: OrderStatus;
  distributorId?: string;
  excludeTerminal?: boolean;
}) {
  let sql = `SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE 1=1`;
  const params: string[] = [];
  if (filters?.status) {
    sql += ` AND status = ?`;
    params.push(filters.status);
  }
  if (filters?.distributorId) {
    sql += ` AND distributor_id = ?`;
    params.push(filters.distributorId);
  }
  if (filters?.excludeTerminal) {
    sql += ` AND status NOT IN ('rejected','cancelled')`;
  }
  const row = await queryOne(sql, params);
  return Number(row?.total ?? 0);
}

export async function countOrders(filters?: {
  distributorId?: string;
  statuses?: OrderStatus[];
}) {
  let sql = `SELECT COUNT(*) AS c FROM orders WHERE 1=1`;
  const params: string[] = [];
  if (filters?.distributorId) {
    sql += ` AND distributor_id = ?`;
    params.push(filters.distributorId);
  }
  if (filters?.statuses?.length) {
    sql += ` AND status IN (${filters.statuses.map(() => "?").join(",")})`;
    params.push(...filters.statuses);
  }
  const row = await queryOne(sql, params);
  return Number(row?.c ?? 0);
}

export async function listInventoryTransactions(
  limit = 25
): Promise<InventoryTransaction[]> {
  const rows = await queryAll(
    `SELECT t.*, p.name AS product_name, p.sku AS product_sku
     FROM inventory_transactions t
     LEFT JOIN products p ON p.id = t.product_id
     ORDER BY t.created_at DESC
     LIMIT ?`,
    [limit]
  );
  return rows.map((r) =>
    mapInventoryTransaction(r, {
      name: String(r.product_name || "Product"),
      sku: String(r.product_sku || "—"),
    })
  );
}

export async function getAdminDashboardStats() {
  const [
    productCount,
    distributorCount,
    pendingCount,
    openRequests,
    acceptedCount,
    dispatchedCount,
    deliveredCount,
    pendingValue,
    fulfilledValue,
    lowStockCount,
  ] = await Promise.all([
    countActiveProducts(),
    countDistributors(),
    countOrdersByStatus("pending"),
    countOpenStockRequests(),
    countOrdersByStatus("accepted"),
    countOrdersByStatus("dispatched"),
    countOrdersByStatus("delivered"),
    sumOrderValue({ status: "pending" }),
    sumOrderValue({ status: "delivered" }),
    queryOne(
      `SELECT COUNT(*) AS c FROM products
       WHERE is_active = 1 AND stock_qty <= low_stock_threshold`
    ).then((r) => Number(r?.c ?? 0)),
  ]);

  return {
    productCount,
    distributorCount,
    pendingCount,
    openRequests,
    acceptedCount,
    dispatchedCount,
    deliveredCount,
    pendingValue,
    fulfilledValue,
    lowStockCount,
    inPipeline: acceptedCount + dispatchedCount,
  };
}

export async function listPriceChanges(limit = 30): Promise<PriceChange[]> {
  const rows = await queryAll(
    `SELECT * FROM price_changes ORDER BY created_at DESC LIMIT ?`,
    [limit]
  );
  return Promise.all(
    rows.map(async (r) => {
      const product = await getProduct(String(r.product_id));
      return mapPriceChange(
        r,
        product ? { name: product.name, sku: product.sku } : null
      );
    })
  );
}

export async function getDistributorDashboardStats(distributorId: string) {
  const [
    openOrders,
    deliveredOrders,
    openRequests,
    lifetimeValue,
    recentOrders,
  ] = await Promise.all([
    countOrders({
      distributorId,
      statuses: ["pending", "accepted", "dispatched"],
    }),
    countOrders({ distributorId, statuses: ["delivered"] }),
    queryOne(
      `SELECT COUNT(*) AS c FROM stock_requests
       WHERE distributor_id = ? AND status = 'open'`,
      [distributorId]
    ).then((r) => Number(r?.c ?? 0)),
    sumOrderValue({ distributorId, excludeTerminal: true }),
    listOrders({ distributorId }).then((orders) => orders.slice(0, 5)),
  ]);

  return {
    openOrders,
    deliveredOrders,
    openRequests,
    lifetimeValue,
    recentOrders,
  };
}
