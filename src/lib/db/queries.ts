import { queryAll, queryOne } from "@/lib/db";
import {
  mapCategory,
  mapInventoryTransaction,
  mapOrder,
  mapOrderItem,
  mapPayment,
  mapPriceChange,
  mapProduct,
  mapStockRequest,
  mapUser,
} from "@/lib/db/mappers";
import type {
  Category,
  InventoryTransaction,
  Order,
  OrderStatus,
  Payment,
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
  let cat = null;
  if (row.category_id) {
    const catRow = await queryOne(`SELECT * FROM categories WHERE id = ?`, [
      String(row.category_id),
    ]);
    cat = catRow ? mapCategory(catRow) : null;
  }
  return mapProduct(row, cat);
}

export async function listLowStockProducts(limit = 12): Promise<Product[]> {
  const rows = await queryAll(
    `SELECT * FROM products
     WHERE is_active = 1 AND stock_qty <= low_stock_threshold
     ORDER BY stock_qty ASC, name ASC
     LIMIT ?`,
    [limit]
  );
  const cats = Object.fromEntries(
    (await listCategories()).map((c) => [c.id, c])
  );
  return rows.map((r) =>
    mapProduct(r, r.category_id ? cats[String(r.category_id)] : null)
  );
}

async function attachOrderExtras(
  row: Record<string, unknown>,
  opts?: { includePayments?: boolean }
): Promise<Order> {
  const [order] = await attachOrdersExtrasBatch([row], opts);
  return order;
}

async function attachOrdersExtrasBatch(
  rows: Record<string, unknown>[],
  opts?: { includePayments?: boolean }
): Promise<Order[]> {
  if (!rows.length) return [];

  const orderIds = rows.map((row) => String(row.id));
  const distributorIds = [
    ...new Set(rows.map((row) => String(row.distributor_id))),
  ];

  const itemPlaceholders = orderIds.map(() => "?").join(",");
  const itemRows = await queryAll(
    `SELECT * FROM order_items WHERE order_id IN (${itemPlaceholders})`,
    orderIds
  );
  const itemsByOrder = new Map<string, ReturnType<typeof mapOrderItem>[]>();
  for (const item of itemRows) {
    const orderId = String(item.order_id);
    const list = itemsByOrder.get(orderId);
    const mapped = mapOrderItem(item);
    if (list) list.push(mapped);
    else itemsByOrder.set(orderId, [mapped]);
  }

  const userPlaceholders = distributorIds.map(() => "?").join(",");
  const userRows = await queryAll(
    `SELECT * FROM users WHERE id IN (${userPlaceholders})`,
    distributorIds
  );
  const usersById = Object.fromEntries(
    userRows.map((user) => [String(user.id), mapUser(user)])
  );

  const paymentsByOrder = new Map<string, Payment[]>();
  if (opts?.includePayments) {
    const paymentRows = await queryAll(
      `SELECT p.*,
              o.order_number AS order_number,
              d.full_name AS distributor_name,
              c.full_name AS confirmed_by_name
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       JOIN users d ON d.id = p.distributor_id
       JOIN users c ON c.id = p.confirmed_by
       WHERE p.order_id IN (${itemPlaceholders})
       ORDER BY p.confirmed_at DESC`,
      orderIds
    );
    for (const payment of paymentRows) {
      const orderId = String(payment.order_id);
      const list = paymentsByOrder.get(orderId);
      const mapped = mapPayment(payment);
      if (list) list.push(mapped);
      else paymentsByOrder.set(orderId, [mapped]);
    }
  }

  return rows.map((row) => {
    const id = String(row.id);
    const user = usersById[String(row.distributor_id)] || null;
    return mapOrder(row, {
      order_items: itemsByOrder.get(id) || [],
      users: user,
      profiles: user,
      payments: opts?.includePayments
        ? paymentsByOrder.get(id) || []
        : undefined,
    });
  });
}

export async function listOrders(filters?: {
  status?: string;
  distributorId?: string;
  headId?: string;
  limit?: number;
}): Promise<Order[]> {
  let sql = `SELECT o.* FROM orders o`;
  const params: Array<string | number> = [];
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
  if (filters?.limit && filters.limit > 0) {
    sql += ` LIMIT ?`;
    params.push(filters.limit);
  }
  const rows = await queryAll(sql, params);
  return attachOrdersExtrasBatch(rows);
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
  limit?: number;
}): Promise<StockRequest[]> {
  let sql = `SELECT * FROM stock_requests WHERE 1=1`;
  const params: Array<string | number> = [];
  if (opts?.distributorId) {
    sql += ` AND distributor_id = ?`;
    params.push(opts.distributorId);
  }
  sql += ` ORDER BY created_at DESC`;
  if (opts?.limit && opts.limit > 0) {
    sql += ` LIMIT ?`;
    params.push(opts.limit);
  }
  const rows = await queryAll(sql, params);
  if (!rows.length) return [];

  const distributorIds = [
    ...new Set(rows.map((r) => String(r.distributor_id))),
  ];
  const productIds = [...new Set(rows.map((r) => String(r.product_id)))];

  const [userRows, productRows, categories] = await Promise.all([
    queryAll(
      `SELECT * FROM users WHERE id IN (${distributorIds.map(() => "?").join(",")})`,
      distributorIds
    ),
    queryAll(
      `SELECT * FROM products WHERE id IN (${productIds.map(() => "?").join(",")})`,
      productIds
    ),
    listCategories(),
  ]);

  const usersById = Object.fromEntries(
    userRows.map((user) => [String(user.id), mapUser(user)])
  );
  const cats = Object.fromEntries(categories.map((c) => [c.id, c]));
  const productsById = Object.fromEntries(
    productRows.map((product) => [
      String(product.id),
      mapProduct(
        product,
        product.category_id ? cats[String(product.category_id)] : null
      ),
    ])
  );

  return rows.map((r) => {
    const user = usersById[String(r.distributor_id)] || null;
    return mapStockRequest(r, {
      users: user,
      profiles: user,
      products: productsById[String(r.product_id)] || null,
    });
  });
}

export async function countActiveProducts() {
  const row = await queryOne(
    `SELECT COUNT(*) AS c FROM products WHERE is_active = 1`
  );
  return Number(row?.c ?? 0);
}

export async function countDistributors(opts?: { headId?: string }) {
  const row = opts?.headId
    ? await queryOne(
        `SELECT COUNT(*) AS c FROM users
         WHERE role = 'DISTRIBUTOR' AND head_id = ?`,
        [opts.headId]
      )
    : await queryOne(
        `SELECT COUNT(*) AS c FROM users WHERE role = 'DISTRIBUTOR'`
      );
  return Number(row?.c ?? 0);
}

export async function countOrdersByStatus(
  status: OrderStatus,
  opts?: { headId?: string }
) {
  const row = opts?.headId
    ? await queryOne(
        `SELECT COUNT(*) AS c FROM orders o
         JOIN users d ON d.id = o.distributor_id
         WHERE o.status = ? AND d.head_id = ?`,
        [status, opts.headId]
      )
    : await queryOne(`SELECT COUNT(*) AS c FROM orders WHERE status = ?`, [
        status,
      ]);
  return Number(row?.c ?? 0);
}

export async function countOpenStockRequests(opts?: { headId?: string }) {
  const row = opts?.headId
    ? await queryOne(
        `SELECT COUNT(*) AS c FROM stock_requests sr
         JOIN users d ON d.id = sr.distributor_id
         WHERE sr.status = 'open' AND d.head_id = ?`,
        [opts.headId]
      )
    : await queryOne(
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
  headId?: string;
  excludeTerminal?: boolean;
}) {
  let sql = filters?.headId
    ? `SELECT COALESCE(SUM(o.total_amount), 0) AS total
       FROM orders o
       JOIN users d ON d.id = o.distributor_id
       WHERE d.head_id = ?`
    : `SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE 1=1`;
  const params: string[] = [];
  if (filters?.headId) {
    params.push(filters.headId);
  }
  if (filters?.status) {
    sql += filters?.headId ? ` AND o.status = ?` : ` AND status = ?`;
    params.push(filters.status);
  }
  if (filters?.distributorId) {
    sql += filters?.headId
      ? ` AND o.distributor_id = ?`
      : ` AND distributor_id = ?`;
    params.push(filters.distributorId);
  }
  if (filters?.excludeTerminal) {
    sql += filters?.headId
      ? ` AND o.status NOT IN ('rejected','cancelled')`
      : ` AND status NOT IN ('rejected','cancelled')`;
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

export async function getAdminDashboardStats(opts?: { headId?: string }) {
  const scope = opts?.headId ? { headId: opts.headId } : undefined;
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
    countDistributors(scope),
    countOrdersByStatus("pending", scope),
    countOpenStockRequests(scope),
    countOrdersByStatus("accepted", scope),
    countOrdersByStatus("dispatched", scope),
    countOrdersByStatus("delivered", scope),
    sumOrderValue({ status: "pending", ...scope }),
    sumOrderValue({ status: "delivered", ...scope }),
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
  if (!rows.length) return [];

  const productIds = [...new Set(rows.map((r) => String(r.product_id)))];
  const productRows = await queryAll(
    `SELECT id, name, sku FROM products WHERE id IN (${productIds.map(() => "?").join(",")})`,
    productIds
  );
  const productsById = Object.fromEntries(
    productRows.map((p) => [
      String(p.id),
      { name: String(p.name), sku: String(p.sku) },
    ])
  );

  return rows.map((r) =>
    mapPriceChange(r, productsById[String(r.product_id)] || null)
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
    listOrders({ distributorId, limit: 5 }),
  ]);

  return {
    openOrders,
    deliveredOrders,
    openRequests,
    lifetimeValue,
    recentOrders,
  };
}
