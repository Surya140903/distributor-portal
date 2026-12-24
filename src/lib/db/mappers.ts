import type {
  Category,
  InventoryTransaction,
  Notification,
  Order,
  OrderItem,
  Payment,
  PaymentStatus,
  PriceChange,
  Product,
  StockRequest,
  User,
} from "@/lib/types";
import { derivePaymentStatus } from "@/lib/types";

type Row = Record<string, unknown>;

export function mapUser(row: Row): User {
  // Legacy Turso rows store Above Head as role=HEAD + is_above_head=1.
  // Normalize so admin scoping treats them as ABOVE_HEAD (see all dealers).
  const isAboveHeadFlag =
    Boolean(row.is_above_head) || row.role === "ABOVE_HEAD";
  const rawRole = String(row.role || "") as User["role"];
  const role: User["role"] = isAboveHeadFlag
    ? "ABOVE_HEAD"
    : rawRole;

  return {
    id: String(row.id),
    login_name: String(row.login_name),
    phone_number: (row.phone_number as string) || null,
    full_name: String(row.full_name),
    company_name: (row.company_name as string) || null,
    address: (row.address as string) || null,
    is_active: Boolean(row.is_active),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    role,
    head_id: (row.head_id as string) || null,
    is_above_head: isAboveHeadFlag,
  };
}

export function mapCategory(row: Row): Category {
  return {
    id: String(row.id),
    name: String(row.name),
    description: (row.description as string) || null,
    created_at: String(row.created_at),
  };
}

export function mapProduct(row: Row, category?: Category | null): Product {
  return {
    id: String(row.id),
    name: String(row.name),
    description: (row.description as string) || null,
    sku: String(row.sku),
    category_id: (row.category_id as string) || null,
    price: Number(row.price),
    stock_qty: Number(row.stock_qty),
    low_stock_threshold: Number(row.low_stock_threshold),
    image_path: (row.image_path as string) || null,
    is_active: Boolean(row.is_active),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    categories: category ?? null,
  };
}

export function mapOrderItem(row: Row): OrderItem {
  return {
    id: String(row.id),
    order_id: String(row.order_id),
    product_id: (row.product_id as string) || null,
    product_name: String(row.product_name),
    product_sku: String(row.product_sku),
    unit_price: Number(row.unit_price),
    quantity: Number(row.quantity),
    line_total: Number(row.line_total),
  };
}

export function mapPayment(row: Row): Payment {
  return {
    id: String(row.id),
    order_id: String(row.order_id),
    distributor_id: String(row.distributor_id),
    amount: Number(row.amount),
    note: (row.note as string) || null,
    confirmed_by: String(row.confirmed_by),
    confirmed_at: String(row.confirmed_at),
    created_at: String(row.created_at),
    order_number: row.order_number ? String(row.order_number) : undefined,
    distributor_name: row.distributor_name
      ? String(row.distributor_name)
      : null,
    confirmed_by_name: row.confirmed_by_name
      ? String(row.confirmed_by_name)
      : null,
  };
}

export function mapOrder(row: Row, extras?: Partial<Order>): Order {
  const totalAmount = Number(row.total_amount);
  const amountPaid = Number(row.amount_paid ?? 0);
  const rawStatus = row.payment_status as PaymentStatus | undefined;
  const paymentStatus =
    rawStatus === "pending" || rawStatus === "partial" || rawStatus === "paid"
      ? rawStatus
      : derivePaymentStatus(totalAmount, amountPaid);

  const order: Order = {
    id: String(row.id),
    order_number: String(row.order_number),
    distributor_id: String(row.distributor_id),
    status: row.status as Order["status"],
    total_amount: totalAmount,
    amount_paid: amountPaid,
    payment_status: paymentStatus,
    notes: (row.notes as string) || null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    accepted_at: (row.accepted_at as string) || null,
    dispatched_at: (row.dispatched_at as string) || null,
    delivered_at: (row.delivered_at as string) || null,
    rejected_at: (row.rejected_at as string) || null,
    cancelled_at: (row.cancelled_at as string) || null,
    cancelled_by: (row.cancelled_by as string) || null,
    stock_restored: Boolean(row.stock_restored),
    ...extras,
  };
  if (extras?.users) {
    order.profiles = extras.users;
  }
  return order;
}

export function mapStockRequest(
  row: Row,
  extras?: Partial<StockRequest>
): StockRequest {
  const req: StockRequest = {
    id: String(row.id),
    distributor_id: String(row.distributor_id),
    product_id: String(row.product_id),
    requested_qty: Number(row.requested_qty),
    available_qty_at_request: Number(row.available_qty_at_request),
    message: (row.message as string) || null,
    status: row.status as StockRequest["status"],
    created_at: String(row.created_at),
    fulfilled_at: (row.fulfilled_at as string) || null,
    closed_at: (row.closed_at as string) || null,
    ...extras,
  };
  if (extras?.users) req.profiles = extras.users;
  return req;
}

export function mapPriceChange(
  row: Row,
  product?: Pick<Product, "name" | "sku"> | null
): PriceChange {
  return {
    id: String(row.id),
    product_id: String(row.product_id),
    old_price: Number(row.old_price),
    new_price: Number(row.new_price),
    change_type: row.change_type as PriceChange["change_type"],
    frequency: (row.frequency as PriceChange["frequency"]) || null,
    note: (row.note as string) || null,
    actor_id: (row.actor_id as string) || null,
    created_at: String(row.created_at),
    products: product ?? null,
  };
}

export function mapInventoryTransaction(
  row: Row,
  product?: Pick<Product, "name" | "sku"> | null
): InventoryTransaction {
  return {
    id: String(row.id),
    product_id: String(row.product_id),
    delta: Number(row.delta),
    reason: row.reason as InventoryTransaction["reason"],
    order_id: (row.order_id as string) || null,
    actor_id: (row.actor_id as string) || null,
    note: (row.note as string) || null,
    stock_after: Number(row.stock_after),
    created_at: String(row.created_at),
    products: product ?? null,
  };
}

export function mapNotification(row: Row): Notification {
  let metadata: Record<string, unknown> = {};
  try {
    metadata = JSON.parse(String(row.metadata || "{}"));
  } catch {
    metadata = {};
  }
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    type: String(row.type),
    title: String(row.title),
    body: String(row.body),
    metadata,
    read_at: (row.read_at as string) || null,
    created_at: String(row.created_at),
  };
}
