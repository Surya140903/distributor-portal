export type UserRole = "HEAD" | "DISTRIBUTOR";

export type OrderStatus =
  | "pending"
  | "accepted"
  | "dispatched"
  | "delivered"
  | "rejected"
  | "cancelled";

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
