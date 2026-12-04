import { queryAll, queryOne } from "@/lib/db";
import {
  mapCategory,
  mapOrder,
  mapOrderItem,
  mapProduct,
  mapStockRequest,
  mapUser,
} from "@/lib/db/mappers";
import type {
  Category,
  Order,
  OrderStatus,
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

export async function listDistributors(): Promise<User[]> {
  const rows = await queryAll(
    `SELECT * FROM users WHERE role = 'DISTRIBUTOR' ORDER BY created_at DESC`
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

async function attachOrderExtras(row: Record<string, unknown>): Promise<Order> {
  const items = (
    await queryAll(`SELECT * FROM order_items WHERE order_id = ?`, [
      String(row.id),
    ])
  ).map(mapOrderItem);

  const user = await findUserById(String(row.distributor_id));
  return mapOrder(row, {
    order_items: items,
    users: user,
    profiles: user,
  });
}

export async function listOrders(filters?: {
  status?: string;
  distributorId?: string;
}): Promise<Order[]> {
  let sql = `SELECT * FROM orders WHERE 1=1`;
  const params: string[] = [];
  if (filters?.status) {
    sql += ` AND status = ?`;
    params.push(filters.status);
  }
  if (filters?.distributorId) {
    sql += ` AND distributor_id = ?`;
    params.push(filters.distributorId);
  }
  sql += ` ORDER BY created_at DESC`;
  const rows = await queryAll(sql, params);
  return Promise.all(rows.map(attachOrderExtras));
}

export async function getOrder(
  id: string,
  distributorId?: string
): Promise<Order | null> {
  const row = distributorId
    ? await queryOne(
        `SELECT * FROM orders WHERE id = ? AND distributor_id = ?`,
        [id, distributorId]
      )
    : await queryOne(`SELECT * FROM orders WHERE id = ?`, [id]);
  return row ? attachOrderExtras(row) : null;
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
