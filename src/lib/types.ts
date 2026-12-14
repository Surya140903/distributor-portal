export type UserRole = "ABOVE_HEAD" | "HEAD" | "DISTRIBUTOR";

export type AdminRole = "ABOVE_HEAD" | "HEAD";

export type OrderStatus =
  | "pending"
  | "accepted"
  | "dispatched"
  | "delivered"
  | "rejected"
  | "cancelled";

export type PaymentStatus = "pending" | "partial" | "paid";

export type StockRequestStatus = "open" | "fulfilled" | "closed";

export type InventoryReason =
  | "restock"
  | "admin_adjust"
  | "order_reserve"
  | "order_restore"
  | "initial";

export interface User {
  id: string;
  login_name: string;
  password_hash?: string;
  phone_number: string | null;
  full_name: string;
  company_name: string | null;
  address: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  role: UserRole;
  /** Owning Head for dealers; null for admin roles */
  head_id: string | null;
  /**
   * Turso-compatible Super Admin flag. Used when the legacy role CHECK
   * cannot be rebuilt to include ABOVE_HEAD.
   */
  is_above_head: boolean;
}

/** @deprecated use User — kept as alias during UI migration */
export type Profile = User;

export interface Category {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  description: string | null;
  sku: string;
  category_id: string | null;
  price: number;
  stock_qty: number;
  low_stock_threshold: number;
  image_path: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  categories?: Category | null;
}

export type PriceChangeType = "set" | "percent" | "amount";
export type PriceChangeFrequency = "weekly" | "monthly" | "adhoc";

export interface PriceChange {
  id: string;
  product_id: string;
  old_price: number;
  new_price: number;
  change_type: PriceChangeType;
  frequency: PriceChangeFrequency | null;
  note: string | null;
  actor_id: string | null;
  created_at: string;
  products?: Pick<Product, "name" | "sku"> | null;
}

export interface Order {
  id: string;
  order_number: string;
  distributor_id: string;
  status: OrderStatus;
  total_amount: number;
  amount_paid: number;
  payment_status: PaymentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  accepted_at: string | null;
  dispatched_at: string | null;
  delivered_at: string | null;
  rejected_at: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  stock_restored: boolean;
  users?: User | null;
  profiles?: User | null;
  order_items?: OrderItem[];
  payments?: Payment[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  product_sku: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface Payment {
  id: string;
  order_id: string;
  distributor_id: string;
  amount: number;
  note: string | null;
  confirmed_by: string;
  confirmed_at: string;
  created_at: string;
  order_number?: string;
  distributor_name?: string | null;
  confirmed_by_name?: string | null;
}

export interface InventoryTransaction {
  id: string;
  product_id: string;
  delta: number;
  reason: InventoryReason;
  order_id: string | null;
  actor_id: string | null;
  note: string | null;
  stock_after: number;
  created_at: string;
  products?: Pick<Product, "name" | "sku"> | null;
}

export interface StockRequest {
  id: string;
  distributor_id: string;
  product_id: string;
  requested_qty: number;
  available_qty_at_request: number;
  message: string | null;
  status: StockRequestStatus;
  created_at: string;
  fulfilled_at: string | null;
  closed_at: string | null;
  users?: User | null;
  profiles?: User | null;
  products?: Product | null;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

export interface CartItem {
  productId: string;
  name: string;
  sku: string;
  price: number;
  quantity: number;
  stockQty: number;
  imagePath: string | null;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  dispatched: "Dispatched",
  delivered: "Delivered",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  accepted: "bg-blue-100 text-blue-800",
  dispatched: "bg-indigo-100 text-indigo-800",
  delivered: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
  cancelled: "bg-slate-100 text-slate-700",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Pending",
  partial: "Partially Paid",
  paid: "Received",
};

export const PAYMENT_STATUS_COLORS: Record<PaymentStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  partial: "bg-sky-100 text-sky-800",
  paid: "bg-emerald-100 text-emerald-800",
};

export function orderBalanceDue(order: Pick<Order, "total_amount" | "amount_paid">) {
  return Math.max(0, Number(order.total_amount) - Number(order.amount_paid));
}

export function derivePaymentStatus(
  totalAmount: number,
  amountPaid: number
): PaymentStatus {
  const paid = Number(amountPaid) || 0;
  const total = Number(totalAmount) || 0;
  if (paid <= 0) return "pending";
  if (paid + 1e-9 >= total) return "paid";
  return "partial";
}
