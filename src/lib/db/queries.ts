import { getDb } from "@/lib/db";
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

export function findUserByLogin(loginName: string) {
  const row = getDb()
    .prepare(`SELECT * FROM users WHERE login_name = ? COLLATE NOCASE`)
    .get(loginName) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    ...mapUser(row),
    password_hash: String(row.password_hash),
  };
}

export function findUserById(id: string): User | null {
  const row = getDb()
    .prepare(`SELECT * FROM users WHERE id = ?`)
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapUser(row) : null;
}

export function listDistributors(): User[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM users WHERE role = 'DISTRIBUTOR' ORDER BY created_at DESC`
    )
    .all() as Record<string, unknown>[];
  return rows.map(mapUser);
}

export function listCategories(): Category[] {
  return (
    getDb().prepare(`SELECT * FROM categories ORDER BY name`).all() as Record<
      string,
      unknown
    >[]
  ).map(mapCategory);
}

export function listProducts(opts?: {
  activeOnly?: boolean;
}): Product[] {
  const db = getDb();
  const rows = (
    opts?.activeOnly
      ? db
          .prepare(
            `SELECT * FROM products WHERE is_active = 1 ORDER BY name`
          )
          .all()
      : db
          .prepare(`SELECT * FROM products ORDER BY created_at DESC`)
          .all()
  ) as Record<string, unknown>[];

  const cats = Object.fromEntries(listCategories().map((c) => [c.id, c]));
  return rows.map((r) =>
    mapProduct(r, r.category_id ? cats[String(r.category_id)] : null)
  );
}

export function getProduct(id: string): Product | null {
  const row = getDb()
    .prepare(`SELECT * FROM products WHERE id = ?`)
    .get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  const cat = row.category_id
    ? listCategories().find((c) => c.id === row.category_id) || null
    : null;
  return mapProduct(row, cat);
}

function attachOrderExtras(row: Record<string, unknown>): Order {
  const items = (
    getDb()
      .prepare(`SELECT * FROM order_items WHERE order_id = ?`)
      .all(String(row.id)) as Record<string, unknown>[]
  ).map(mapOrderItem);

  const user = findUserById(String(row.distributor_id));
  return mapOrder(row, {
    order_items: items,
    users: user,
    profiles: user,
  });
}

export function listOrders(filters?: {
  status?: string;
  distributorId?: string;
}): Order[] {
  const db = getDb();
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
  const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];
  return rows.map(attachOrderExtras);
}

export function getOrder(id: string, distributorId?: string): Order | null {
  const row = (
    distributorId
      ? getDb()
          .prepare(
            `SELECT * FROM orders WHERE id = ? AND distributor_id = ?`
          )
          .get(id, distributorId)
      : getDb().prepare(`SELECT * FROM orders WHERE id = ?`).get(id)
  ) as Record<string, unknown> | undefined;
  return row ? attachOrderExtras(row) : null;
}

export function listStockRequests(opts?: {
  distributorId?: string;
}): StockRequest[] {
  const db = getDb();
  const rows = (
    opts?.distributorId
      ? db
          .prepare(
            `SELECT * FROM stock_requests WHERE distributor_id = ? ORDER BY created_at DESC`
          )
          .all(opts.distributorId)
      : db
          .prepare(`SELECT * FROM stock_requests ORDER BY created_at DESC`)
          .all()
  ) as Record<string, unknown>[];

  return rows.map((r) => {
    const user = findUserById(String(r.distributor_id));
    const product = getProduct(String(r.product_id));
    return mapStockRequest(r, {
      users: user,
      profiles: user,
      products: product,
    });
  });
}

export function countActiveProducts() {
  return (
    getDb()
      .prepare(`SELECT COUNT(*) AS c FROM products WHERE is_active = 1`)
      .get() as { c: number }
  ).c;
}

export function countDistributors() {
  return (
    getDb()
      .prepare(
        `SELECT COUNT(*) AS c FROM users WHERE role = 'DISTRIBUTOR'`
      )
      .get() as { c: number }
  ).c;
}

export function countOrdersByStatus(status: OrderStatus) {
  return (
    getDb()
      .prepare(`SELECT COUNT(*) AS c FROM orders WHERE status = ?`)
      .get(status) as { c: number }
  ).c;
}

export function countOpenStockRequests() {
  return (
    getDb()
      .prepare(
        `SELECT COUNT(*) AS c FROM stock_requests WHERE status = 'open'`
      )
      .get() as { c: number }
  ).c;
}

export function distributorOrderTotals(ids: string[]) {
  const totals: Record<string, number> = {};
  if (!ids.length) return totals;
  const placeholders = ids.map(() => "?").join(",");
  const rows = getDb()
    .prepare(
      `SELECT distributor_id, total_amount FROM orders
       WHERE distributor_id IN (${placeholders})
         AND status NOT IN ('rejected','cancelled')`
    )
    .all(...ids) as { distributor_id: string; total_amount: number }[];
  for (const row of rows) {
    totals[row.distributor_id] =
      (totals[row.distributor_id] || 0) + Number(row.total_amount);
  }
  return totals;
}
